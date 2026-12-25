"use server";
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "./auth";
import { db } from "./db";
import { getExercise } from "./exercises";
import { getActiveWorkout, getLastSets, getPlan } from "./queries";
import { plan, planExercise, user as userTable, workout, workoutSet } from "./schema";
import { templates } from "./templates";

type Result = { ok: true } | { ok: false; error: string };
const fail = (error: string): Result => ({ ok: false, error });

const slug = z.string().refine((s) => !!getExercise(s));
const int = (min: number, max: number) => z.number().int().min(min).max(max);
const planInput = z.object({
  name: z.string().trim().min(1).max(80),
  items: z.array(z.object({ slug, sets: int(1, 20), reps: int(1, 100), restSeconds: int(0, 900) })).min(1).max(30),
});
const setsInput = z.array(z.object({
  slug, exercisePosition: int(0, 100), position: int(0, 100), weight: z.number().min(0).max(1500),
  reps: int(0, 1000), restSeconds: int(0, 900), done: z.boolean(),
})).max(500);

export type PlanInput = z.input<typeof planInput>;
export type SetInput = z.input<typeof setsInput>[number];

/* ---------- Plans ---------- */

async function insertPlan(userId: string, input: z.output<typeof planInput>) {
  await db.transaction(async (tx) => {
    const [row] = await tx.insert(plan).values({ userId, name: input.name }).returning({ id: plan.id });
    await tx.insert(planExercise).values(input.items.map((item, position) => ({ ...item, position, planId: row.id })));
  });
}

export async function savePlan(id: string | null, input: PlanInput): Promise<Result> {
  const user = await requireUser();
  const parsed = planInput.safeParse(input);
  if (!parsed.success) return fail("Give the plan a name and at least one exercise, and check the numbers.");
  if (!id) await insertPlan(user.id, parsed.data);
  else {
    if (!(await getPlan(user.id, id))) return fail("This plan no longer exists.");
    await db.transaction(async (tx) => {
      await tx.update(plan).set({ name: parsed.data.name, updatedAt: new Date() }).where(eq(plan.id, id));
      await tx.delete(planExercise).where(eq(planExercise.planId, id));
      await tx.insert(planExercise).values(parsed.data.items.map((item, position) => ({ ...item, position, planId: id })));
    });
  }
  revalidatePath("/", "layout");
  redirect("/plans");
}

export async function addTemplate(templateId: string) {
  const user = await requireUser();
  const t = templates.find((x) => x.id === templateId);
  if (!t) return;
  await insertPlan(user.id, {
    name: t.name, items: t.items.map(([slug, sets, reps, restSeconds]) => ({ slug, sets, reps, restSeconds })),
  });
  revalidatePath("/", "layout");
}

export async function deletePlan(id: string) {
  const user = await requireUser();
  if (await getPlan(user.id, id)) await db.delete(plan).where(eq(plan.id, id));
  revalidatePath("/", "layout");
  redirect("/plans");
}

/* ---------- Workouts ---------- */

export async function startWorkout(planId: string | null) {
  const user = await requireUser();
  const active = await getActiveWorkout(user.id);
  if (active) redirect(`/workout/${active.id}`);

  const source = planId ? await getPlan(user.id, planId) : undefined;
  const last = await getLastSets(user.id, source?.exercises.map((e) => e.slug) ?? []);
  const id = await db.transaction(async (tx) => {
    const [row] = await tx.insert(workout)
      .values({ userId: user.id, planId: source?.id, name: source?.name ?? "Open workout" })
      .onConflictDoNothing().returning({ id: workout.id });
    if (!row) return null; // A second tap got here first.
    const sets = (source?.exercises ?? []).flatMap((e, exercisePosition) =>
      Array.from({ length: e.sets }, (_, position) => ({
        workoutId: row.id, slug: e.slug, exercisePosition, position, reps: e.reps, restSeconds: e.restSeconds,
        weight: (last[e.slug]?.[position] ?? last[e.slug]?.at(-1))?.weight ?? 0,
      })));
    if (sets.length) await tx.insert(workoutSet).values(sets);
    return row.id;
  }) ?? (await getActiveWorkout(user.id))?.id;
  revalidatePath("/", "layout");
  redirect(id ? `/workout/${id}` : "/today");
}

export async function lastSetsFor(exercise: string) {
  const user = await requireUser();
  return (await getLastSets(user.id, [String(exercise)]))[exercise] ?? [];
}

/** Replaces every set of a workout in progress, so a retry is always safe. */
async function writeSets(id: string, input: SetInput[], finish: boolean): Promise<Result> {
  const user = await requireUser();
  const parsed = setsInput.safeParse(input);
  if (!parsed.success || !z.uuid().safeParse(id).success) return fail("One of the numbers is out of range.");
  const sets = finish ? parsed.data.filter((s) => s.done && s.reps > 0) : parsed.data;
  if (finish && !sets.length) return fail("Tick off at least one set first, or discard the workout.");
  return db.transaction(async (tx) => {
    const [row] = await tx.select({ id: workout.id }).from(workout)
      .where(and(eq(workout.id, id), eq(workout.userId, user.id), isNull(workout.finishedAt))).for("update");
    if (!row) return fail("This workout was already finished or discarded.");
    await tx.delete(workoutSet).where(eq(workoutSet.workoutId, id));
    if (sets.length) await tx.insert(workoutSet).values(sets.map((s) => ({ ...s, workoutId: id })));
    if (finish) await tx.update(workout).set({ finishedAt: new Date() }).where(eq(workout.id, id));
    return { ok: true } as const;
  });
}

export async function saveSets(id: string, sets: SetInput[]) {
  return writeSets(id, sets, false);
}

export async function finishWorkout(id: string, sets: SetInput[]) {
  const result = await writeSets(id, sets, true);
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

export async function deleteWorkout(id: string) {
  const user = await requireUser();
  if (z.uuid().safeParse(id).success)
    await db.delete(workout).where(and(eq(workout.id, id), eq(workout.userId, user.id)));
  revalidatePath("/", "layout");
  redirect("/today");
}

/* ---------- Settings ---------- */

export async function setUnit(unit: string) {
  const user = await requireUser();
  if (unit !== "kg" && unit !== "lb") return;
  await db.update(userTable).set({ unit }).where(eq(userTable.id, user.id));
  revalidatePath("/", "layout");
}
