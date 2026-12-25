import "server-only";
import { and, asc, desc, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "./db";
import type { Food, Macros } from "./food";
import { getUsdaFood } from "./foods";
import { foodEntry, foodTarget, ownFood, savedMeal } from "./schema";

export async function getTargets(userId: string): Promise<Macros | null> {
  const [row] = await db.select().from(foodTarget).where(eq(foodTarget.userId, userId));
  return row ?? null;
}
export const getEntries = (userId: string, day: string) => db.select().from(foodEntry)
  .where(and(eq(foodEntry.userId, userId), eq(foodEntry.day, day))).orderBy(asc(foodEntry.createdAt));

export async function getFoodDays(userId: string, from: string, to: string) {
  const sum = (c: "kcal" | "protein") => sql<number>`sum(${foodEntry[c]})`.mapWith(Number);
  return db.select({ day: foodEntry.day, kcal: sum("kcal"), protein: sum("protein") }).from(foodEntry)
    .where(and(eq(foodEntry.userId, userId), gte(foodEntry.day, from), lte(foodEntry.day, to))).groupBy(foodEntry.day);
}

type OwnRow = typeof ownFood.$inferSelect;
export const ownToFood = (r: OwnRow): Food => ({
  key: `own:${r.id}`, name: r.name, per: { kcal: r.kcal, protein: r.protein, carbs: r.carbs, fat: r.fat },
  units: [{ label: r.serving, factor: 1 }, ...(r.grams && r.serving !== "g" ? [{ label: "g", factor: 1 / r.grams }] : [])],
});
export const getOwnFoods = async (userId: string) =>
  (await db.select().from(ownFood).where(eq(ownFood.userId, userId)).orderBy(asc(ownFood.name))).map(ownToFood);
export async function findFood(userId: string, key: string) {
  if (!key.startsWith("own:")) return getUsdaFood(key);
  const [row] = await db.select().from(ownFood).where(and(eq(ownFood.userId, userId), sql`${ownFood.id}::text = ${key.slice(4)}`));
  return row && ownToFood(row);
}

/** The last things eaten, each once, newest first. */
export async function getRecentFoods(userId: string) {
  const rows = await db.select().from(foodEntry).where(eq(foodEntry.userId, userId)).orderBy(desc(foodEntry.createdAt)).limit(300);
  const seen = new Set<string>();
  return rows.filter((r) => {
    const id = r.foodKey ?? r.name;
    return !seen.has(id) && !!seen.add(id);
  }).slice(0, 25).map((r) => ({ ...r, food: r.foodKey?.startsWith("usda:") ? getUsdaFood(r.foodKey) : undefined }));
}
export const getSavedMeals = (userId: string) => db.select().from(savedMeal).where(eq(savedMeal.userId, userId)).orderBy(asc(savedMeal.name));
