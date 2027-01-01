"use server";
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "./auth";
import { db } from "./db";
import { keepSets } from "./groups";
import { getProgram, itemsFor, progressOf, type Item } from "./programs";
import { int, kind, planInput, slug, type PlanInput } from "./plan-input";
import { startingSets } from "./plan-sets";
import { dayKey, getActiveRun, getActiveWorkout, getLastSets, getPlan, getTimeZone } from "./queries";
import { bodyWeight, exerciseNote, exerciseUnit, plan, planExercise, programRun, user as userTable, workout, workoutSet } from "./schema";
import { updateNotionOf } from "./notion";
import { tellCoach } from "./push";
import { plural } from "./schedule";
import type { scheduleInput } from "./schedule-input";
import { templates } from "./templates";

type Result = { ok: true } | { ok: false; error: string };
const fail = (error: string): Result => ({ ok: false, error });

const setsInput = z.array(z.object({
  slug, exercisePosition: int(0, 100), position: int(0, 100), weight: z.number().min(0).max(1500),
  reps: int(0, 1000), restSeconds: int(0, 900), done: z.boolean(),
  kind, linked: z.boolean().default(false),
})).max(500);

export type SetInput = z.input<typeof setsInput>[number];

/* ---------- Plans ---------- */

const columns = (s: z.output<typeof scheduleInput>) => ({ days: s && s.days, weeks: s && s.weeks, startsOn: s && s.startsOn });

async function insertPlan(userId: string, input: z.output<typeof planInput>) {
  await db.transaction(async (tx) => {
    const [row] = await tx.insert(plan).values({ userId, name: input.name, ...columns(input.schedule) }).returning({ id: plan.id });
    await tx.insert(planExercise).values(input.items.map((item, position) => ({ ...item, position, planId: row.id })));
  });
}

export async function savePlan(id: string | null, input: PlanInput): Promise<Result> {
  const user = await requireUser();
  const parsed = planInput.safeParse(input);
  if (!parsed.success) return fail("Give the routine a name and at least one exercise, and check the numbers and days.");
  if (!id) await insertPlan(user.id, parsed.data);
  else {
    const old = await getPlan(user.id, id);
    if (!old) return fail("This routine no longer exists.");
    await db.transaction(async (tx) => {
      await tx.update(plan).set({
        name: parsed.data.name, updatedAt: new Date(),
        ...(!old.coachId && columns(parsed.data.schedule)), // The coach plans the days of what they sent.
      }).where(eq(plan.id, id));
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
    name: t.name, schedule: null, items: t.items.map(([slug, sets, reps, restSeconds]) => ({ slug, sets, reps, restSeconds, setList: null, linked: false })),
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

async function createWorkout(userId: string, items: Item[], values: Omit<typeof workout.$inferInsert, "userId">) {
  const active = await getActiveWorkout(userId);
  if (active) redirect(`/workout/${active.id}`);
  const last = await getLastSets(userId, items.map((e) => e.slug));
  const id = await db.transaction(async (tx) => {
    const [row] = await tx.insert(workout).values({ ...values, userId }).onConflictDoNothing().returning({ id: workout.id });
    if (!row) return null; // A second tap got here first.
    const sets = items.flatMap((e, exercisePosition) => startingSets(e, last[e.slug]).map((s, position) => ({ ...s, workoutId: row.id, slug: e.slug, linked: e.linked, exercisePosition, position })));
    if (sets.length) await tx.insert(workoutSet).values(sets);
    return row.id;
  }) ?? (await getActiveWorkout(userId))?.id;
  revalidatePath("/", "layout");
  redirect(id ? `/workout/${id}` : "/today");
}

export async function startWorkout(planId: string | null) {
  const user = await requireUser();
  const source = planId ? await getPlan(user.id, planId) : undefined;
  await createWorkout(user.id, source?.exercises ?? [], { planId: source?.id, name: source?.name ?? "Open workout" });
}

/** Starts one day of the program being followed, in any order. */
export async function startProgramDayAt(week: number, day: number) {
  const user = await requireUser();
  const run = await getActiveRun(user.id), program = run && getProgram(run.programId);
  if (!run || !program) redirect("/programs");
  if (!int(1, program.weeks).safeParse(week).success || !int(1, program.days.length).safeParse(day).success) redirect("/today");
  await createWorkout(user.id, itemsFor(program, week, day), { name: program.days[day - 1].name, runId: run.id, programWeek: week, programDay: day });
}

/** Starts the next day of the program being followed. */
export async function startProgramDay() {
  const user = await requireUser();
  const run = await getActiveRun(user.id), program = run && getProgram(run.programId);
  if (!run || !program) redirect("/programs");
  const at = progressOf(program, run.trained);
  if (at.finished) redirect("/today");
  await createWorkout(user.id, itemsFor(program, at.week, at.day), {
    name: program.days[at.day - 1].name, runId: run.id, programWeek: at.week, programDay: at.day,
  });
}

export async function startProgram(programId: string) {
  const user = await requireUser();
  if (!getProgram(programId)) return;
  await db.transaction(async (tx) => {
    await tx.update(programRun).set({ endedAt: new Date() }).where(and(eq(programRun.userId, user.id), isNull(programRun.endedAt)));
    await tx.insert(programRun).values({ userId: user.id, programId }).onConflictDoNothing();
  });
  revalidatePath("/", "layout");
  redirect("/today?split=program");
}

export async function endProgram() {
  const user = await requireUser();
  await db.update(programRun).set({ endedAt: new Date() }).where(and(eq(programRun.userId, user.id), isNull(programRun.endedAt)));
  revalidatePath("/", "layout");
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
  const sets = finish ? keepSets(parsed.data, (s) => s.done && s.reps > 0) : parsed.data;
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
  const user = await requireUser(), result = await writeSets(id, sets, true);
  if (result.ok) {
    revalidatePath("/", "layout");
    tellCoach(user.id, "workout", async () => {
      const [w] = await db.select({ name: workout.name, hidden: workout.hidden }).from(workout).where(eq(workout.id, id));
      const done = keepSets(sets, (s) => s.done && s.reps > 0).filter((s) => s.kind !== "warmup");
      return w && !w.hidden ? { title: `${user.name} finished ${w.name}`, body: `${plural(new Set(done.map((s) => s.slug)).size, "exercise")}, ${plural(done.length, "set")}`, path: `/workout/${id}`, tag: `workout-${id}` } : null;
    });
    updateNotionOf(user.id);
  }
  return result;
}

export async function deleteWorkout(id: string) {
  const user = await requireUser();
  if (z.uuid().safeParse(id).success)
    await db.delete(workout).where(and(eq(workout.id, id), eq(workout.userId, user.id)));
  updateNotionOf(user.id);
  revalidatePath("/", "layout");
  redirect("/today");
}

export async function saveNote(exercise: string, text: string): Promise<Result> {
  const user = await requireUser();
  if (!slug.safeParse(exercise).success) return fail("Unknown exercise.");
  const note = String(text).trim().slice(0, 500);
  if (note) await db.insert(exerciseNote).values({ userId: user.id, slug: exercise, note })
    .onConflictDoUpdate({ target: [exerciseNote.userId, exerciseNote.slug], set: { note } });
  else await db.delete(exerciseNote).where(and(eq(exerciseNote.userId, user.id), eq(exerciseNote.slug, exercise)));
  return { ok: true };
}

/** Remembers the unit for one exercise. Back on the unit in settings, there is nothing to remember. */
export async function setExerciseUnit(exercise: string, unit: string): Promise<void> {
  const user = await requireUser();
  if (!slug.safeParse(exercise).success || (unit !== "kg" && unit !== "lb")) return;
  if (unit === user.unit) await db.delete(exerciseUnit).where(and(eq(exerciseUnit.userId, user.id), eq(exerciseUnit.slug, exercise)));
  else await db.insert(exerciseUnit).values({ userId: user.id, slug: exercise, unit })
    .onConflictDoUpdate({ target: [exerciseUnit.userId, exerciseUnit.slug], set: { unit } });
  revalidatePath("/", "layout");
}

/** Saves today's body weight, replacing an earlier entry from the same day. */
export async function logBodyWeight(kg: number): Promise<Result> {
  const user = await requireUser();
  const weight = z.number().min(20).max(500).safeParse(kg);
  if (!weight.success) return fail("Enter a weight between 20 and 500 kg.");
  const day = dayKey(new Date(), await getTimeZone());
  await db.insert(bodyWeight).values({ userId: user.id, day, weight: weight.data })
    .onConflictDoUpdate({ target: [bodyWeight.userId, bodyWeight.day], set: { weight: weight.data } });
  revalidatePath("/progress");
  return { ok: true };
}

export async function deleteBodyWeight(id: string) {
  const user = await requireUser();
  if (z.uuid().safeParse(id).success) await db.delete(bodyWeight).where(and(eq(bodyWeight.id, id), eq(bodyWeight.userId, user.id)));
  revalidatePath("/progress");
}

/* ---------- Settings ---------- */

export async function setUnit(unit: string) {
  const user = await requireUser();
  if (unit !== "kg" && unit !== "lb") return;
  await db.update(userTable).set({ unit }).where(eq(userTable.id, user.id));
  revalidatePath("/", "layout");
}
