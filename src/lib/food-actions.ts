"use server";
import { and, asc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "./auth";
import { db } from "./db";
import { TARGETS_ERROR, targetsInput } from "./targets";
import { isDay, macrosFor, MEALS, scale, type Food, type MealItem } from "./food";
import { readCode } from "./barcode";
import { findFood, getOwnByBarcode } from "./food-queries";
import { findProduct } from "./products";
import { foodEntry, foodTarget, ownFood, savedMeal } from "./schema";
import { addDays } from "./stats";

type Result = { ok: true } | { ok: false; error: string };
const fail = (error: string): Result => ({ ok: false, error });
const done = (): Result => { revalidatePath("/food"); revalidatePath("/food/plan"); return { ok: true }; };

const grams = z.number().min(0).max(2000), kcal = z.number().min(0).max(20000);
const macros = { kcal, protein: grams, carbs: grams, fat: grams };
const amount = z.number().positive().max(10000);
const place = z.object({ day: z.string().refine(isDay), meal: z.enum(MEALS) });
const id = z.uuid();
export type Place = z.input<typeof place>;

export async function saveTargets(input: z.input<typeof targetsInput>): Promise<Result> {
  const user = await requireUser();
  const t = targetsInput.safeParse(input), own = { coachId: null, setAt: new Date() };
  if (!t.success) return fail(TARGETS_ERROR);
  await db.insert(foodTarget).values({ ...t.data, ...own, userId: user.id }).onConflictDoUpdate({ target: foodTarget.userId, set: { ...t.data, ...own } });
  revalidatePath("/", "layout");
  redirect("/food");
}

/** Values are worked out here from the stored food, not taken from the browser. */
export async function addFood(where: Place, foodKey: string, n: number, unit: string): Promise<Result> {
  const user = await requireUser();
  const at = place.safeParse(where), eaten = amount.safeParse(n);
  if (!at.success) return fail("Pick a day and a meal.");
  if (!eaten.success) return fail("Enter an amount above 0.");
  const food = await findFood(user.id, String(foodKey));
  const values = food && macrosFor(food, eaten.data, String(unit));
  if (!food || !values) return fail("That food is no longer available.");
  await db.insert(foodEntry).values({ ...at.data, ...values, userId: user.id, foodKey: food.key, name: food.name, amount: eaten.data, unit });
  return done();
}

/** Several foods at once, all or none. As above, only the food and amount come from the browser. */
export async function addFoods(where: Place, list: { key: string; n: number; unit: string }[]): Promise<Result> {
  const user = await requireUser();
  const at = place.safeParse(where), picks = z.array(z.object({ key: z.string().max(80), n: amount, unit: z.string().max(80) })).min(1).max(12).safeParse(list);
  if (!at.success) return fail("Pick a day and a meal.");
  if (!picks.success) return fail("Check the amounts and try again.");
  const items = await Promise.all(picks.data.map(async ({ key, n, unit }): Promise<MealItem | null> => {
    const food = await findFood(user.id, key), values = food && macrosFor(food, n, unit);
    return food && values ? { ...values, foodKey: food.key, name: food.name, amount: n, unit } : null;
  }));
  if (items.some((i) => !i)) return fail("One of these foods is no longer available.");
  await addItems(user.id, at.data, items as MealItem[]);
  return done();
}

const quickInput = z.object({ name: z.string().trim().max(120), ...macros });
export async function quickAdd(where: Place, input: z.input<typeof quickInput>): Promise<Result> {
  const user = await requireUser();
  const at = place.safeParse(where), q = quickInput.safeParse(input);
  if (!at.success || !q.success) return fail("Check the numbers and try again.");
  await db.insert(foodEntry).values({ ...at.data, ...q.data, name: q.data.name || "Quick add", userId: user.id, amount: 1, unit: "serving" });
  return done();
}

/** Logs the same thing again. */
export async function repeatEntry(where: Place, entryId: string): Promise<Result> {
  const user = await requireUser();
  const at = place.safeParse(where);
  if (!at.success || !id.safeParse(entryId).success) return fail("Pick a day and a meal.");
  const [e] = await db.select().from(foodEntry).where(and(eq(foodEntry.id, entryId), eq(foodEntry.userId, user.id)));
  if (!e) return fail("That entry was deleted.");
  const { id: _, createdAt: __, ...copy } = e;
  await db.insert(foodEntry).values({ ...copy, ...at.data });
  return done();
}

export async function changeAmount(entryId: string, n: number): Promise<Result> {
  const user = await requireUser();
  const next = amount.safeParse(n);
  if (!next.success || !id.safeParse(entryId).success) return fail("Enter an amount above 0.");
  const mine = and(eq(foodEntry.id, entryId), eq(foodEntry.userId, user.id));
  const [e] = await db.select().from(foodEntry).where(mine);
  if (!e) return fail("That entry was deleted.");
  await db.update(foodEntry).set({ amount: next.data, ...scale(e, next.data / e.amount) }).where(mine);
  return done();
}
export async function deleteEntry(entryId: string): Promise<Result> {
  const user = await requireUser();
  if (id.safeParse(entryId).success) await db.delete(foodEntry).where(and(eq(foodEntry.id, entryId), eq(foodEntry.userId, user.id)));
  return done();
}

const mealItems = (userId: string, where: Place) => db.select().from(foodEntry)
  .where(and(eq(foodEntry.userId, userId), eq(foodEntry.day, where.day), eq(foodEntry.meal, where.meal))).orderBy(asc(foodEntry.createdAt));
async function addItems(userId: string, where: Place, items: MealItem[]) {
  // Spaced a millisecond apart so they keep their order.
  const at = Date.now();
  await db.insert(foodEntry).values(items.map(({ foodKey, name, amount: n, unit, kcal: k, protein, carbs, fat }, i) => ({
    userId, day: where.day, meal: where.meal, foodKey, name, amount: n, unit, kcal: k, protein, carbs, fat, createdAt: new Date(at + i),
  })));
}
export async function copyYesterday(where: Place): Promise<Result> {
  const user = await requireUser();
  const at = place.safeParse(where);
  if (!at.success) return fail("Pick a day and a meal.");
  const items = await mealItems(user.id, { day: addDays(at.data.day, -1), meal: at.data.meal });
  if (!items.length) return fail("Nothing was logged for this meal the day before.");
  await addItems(user.id, at.data, items);
  return done();
}
export async function saveMeal(where: Place, name: string): Promise<Result> {
  const user = await requireUser();
  const at = place.safeParse(where), title = z.string().trim().min(1).max(80).safeParse(name);
  if (!at.success || !title.success) return fail("Give the meal a name.");
  const items = await mealItems(user.id, at.data);
  if (!items.length) return fail("There is nothing in this meal to save.");
  await db.insert(savedMeal).values({ userId: user.id, name: title.data, items: items.map(({ foodKey, name: n, amount: a, unit, kcal: k, protein, carbs, fat }) => ({ foodKey, name: n, amount: a, unit, kcal: k, protein, carbs, fat })) });
  return done();
}
export async function logSavedMeal(where: Place, mealId: string): Promise<Result> {
  const user = await requireUser();
  const at = place.safeParse(where);
  if (!at.success || !id.safeParse(mealId).success) return fail("Pick a day and a meal.");
  const [m] = await db.select().from(savedMeal).where(and(eq(savedMeal.id, mealId), eq(savedMeal.userId, user.id)));
  if (!m) return fail("That meal was deleted.");
  await addItems(user.id, at.data, m.items);
  return done();
}
export async function deleteSavedMeal(mealId: string): Promise<Result> {
  const user = await requireUser();
  if (id.safeParse(mealId).success) await db.delete(savedMeal).where(and(eq(savedMeal.id, mealId), eq(savedMeal.userId, user.id)));
  return done();
}

const ownInput = z.object({ name: z.string().trim().min(1).max(120), serving: z.string().trim().min(1).max(40), grams: z.number().positive().max(5000).nullable(), barcode: z.string().max(20).nullish(), ...macros });
export type OwnFoodInput = z.input<typeof ownInput>;
export async function createFood(input: OwnFoodInput): Promise<{ ok: true; key: string } | { ok: false; error: string }> {
  const user = await requireUser();
  const f = ownInput.safeParse(input);
  if (!f.success) return { ok: false, error: "Give the food a name and a serving, and check the numbers." };
  const [row] = await db.insert(ownFood).values({ ...f.data, barcode: readCode(f.data.barcode ?? ""), userId: user.id }).returning({ id: ownFood.id });
  revalidatePath("/food");
  return { ok: true, key: `own:${row.id}` };
}
export type Scan = { found: "yes"; food: Food } | { found: "partly" | "no"; code: string; name: string } | { found: "bad" | "offline" };
/** Your own foods win over the shared product list, so your corrections stick. */
export async function lookUpBarcode(text: string, format?: string): Promise<Scan> {
  const user = await requireUser();
  const code = readCode(String(text).slice(0, 40), String(format ?? ""));
  if (!code) return { found: "bad" };
  const own = await getOwnByBarcode(user.id, code);
  if (own) return { found: "yes", food: own };
  try {
    const hit = await findProduct(code);
    return hit.found === "yes" ? hit : { found: hit.found, code, name: hit.found === "partly" ? hit.name : "" };
  } catch (e) {
    console.error("Barcode lookup failed:", e instanceof Error ? e.message : e);
    return { found: "offline" };
  }
}
export async function deleteFood(key: string): Promise<Result> {
  const user = await requireUser(), foodId = String(key).replace(/^own:/, "");
  if (id.safeParse(foodId).success) await db.delete(ownFood).where(and(eq(ownFood.id, foodId), eq(ownFood.userId, user.id)));
  return done();
}
