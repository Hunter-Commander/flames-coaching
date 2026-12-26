"use server";
import { eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "./auth";
import { getMyCoach } from "./coach-queries";
import type { Result } from "./coaching";
import { db } from "./db";
import { eatingInput, type Eating } from "./diet";
import { intakeInput, planFor, type IntakeInput, type Saved } from "./intake";
import { dayKey, getTimeZone } from "./queries";
import { bodyWeight, eating, foodTarget, intake, user as userTable } from "./schema";

/** Saves the answers, today's weight and the daily targets worked out from them. Targets a coach set stay. */
export async function saveIntake(input: IntakeInput): Promise<Saved> {
  const user = await requireUser(), read = intakeInput.safeParse(input);
  if (!read.success) return { ok: false, error: "Check your answers and try again." };
  const { name, unit, ...details } = read.data, estimate = planFor(details);
  const day = dayKey(new Date(), await getTimeZone()), row = { ...details, updatedAt: new Date() };
  const macros = estimate && { kcal: estimate.kcal, protein: estimate.protein, carbs: estimate.carbs, fat: estimate.fat, setAt: new Date() };
  await db.transaction(async (tx) => {
    await tx.update(userTable).set({ name, unit }).where(eq(userTable.id, user.id));
    await tx.insert(intake).values({ ...row, userId: user.id }).onConflictDoUpdate({ target: intake.userId, set: row });
    await tx.insert(bodyWeight).values({ userId: user.id, day, weight: details.kg }).onConflictDoUpdate({ target: [bodyWeight.userId, bodyWeight.day], set: { weight: details.kg } });
    if (macros) await tx.insert(foodTarget).values({ ...macros, userId: user.id }).onConflictDoUpdate({ target: foodTarget.userId, set: macros, setWhere: isNull(foodTarget.coachId) });
  });
  const [[target], coach] = await Promise.all([db.select().from(foodTarget).where(eq(foodTarget.userId, user.id)), getMyCoach(user.id)]);
  revalidatePath("/", "layout");
  return {
    ok: true, estimate, kept: target?.coachId && target.coachId === coach?.id ? coach.name : null,
    targets: target ? { kcal: target.kcal, protein: target.protein, carbs: target.carbs, fat: target.fat } : null,
  };
}

export async function skipIntake() {
  const user = await requireUser();
  await db.insert(intake).values({ userId: user.id }).onConflictDoNothing();
  redirect("/today");
}

export async function setShareDetails(on: boolean): Promise<Result> {
  const user = await requireUser();
  await db.update(intake).set({ share: on === true }).where(eq(intake.userId, user.id));
  revalidatePath("/coach");
  return { ok: true };
}

export async function saveEating(input: Eating): Promise<Result> {
  const user = await requireUser(), read = eatingInput.safeParse(input);
  if (!read.success) return { ok: false, error: "Choose what you eat." };
  await db.insert(eating).values({ ...read.data, userId: user.id }).onConflictDoUpdate({ target: eating.userId, set: read.data });
  revalidatePath("/food/plan");
  return { ok: true };
}
