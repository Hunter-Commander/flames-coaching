"use server";
import { and, count, eq, gt, inArray, isNull, ne, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "./auth";
import { getClientWorkout, getCoachByCode, getMyCoach, getProfile, newCode } from "./coach-queries";
import type { Result } from "./coaching";
import { db } from "./db";
import { isDay, type Macros } from "./food";
import { getPlan } from "./queries";
import { coaching, foodTarget, plan, planExercise, socialProfile, workout, workoutComment, workoutLike } from "./schema";
import { MAX_WEEKS } from "./schedule";
import { TARGETS_ERROR, targetsInput } from "./targets";

const fail = (error: string): Result => ({ ok: false, error });
const refresh = () => revalidatePath("/", "layout");
const isId = (id: string) => z.uuid().safeParse(id).success;
const gone = "You can't see this workout any more.";

export async function startCoaching() {
  const user = await requireUser();
  await getProfile(user.id);
  await db.update(socialProfile).set({ coaching: true }).where(eq(socialProfile.userId, user.id));
  refresh();
  redirect("/coach/clients");
}
export async function stopCoaching(): Promise<Result> {
  const user = await requireUser();
  const [{ n }] = await db.select({ n: count() }).from(coaching).where(eq(coaching.coachId, user.id));
  if (n) return fail("Remove your clients first.");
  await db.update(socialProfile).set({ coaching: false }).where(eq(socialProfile.userId, user.id));
  refresh();
  redirect("/coach");
}

/** The client joins by their own choice, so the coach sees nothing until they do. */
export async function joinCoach(code: string): Promise<Result> {
  const user = await requireUser();
  const coach = await getCoachByCode(String(code));
  if (!coach) return fail("This link no longer works. Ask your coach for a new one.");
  if (coach.id === user.id) return fail("This is your own link. Send it to a client.");
  await db.insert(coaching).values({ clientId: user.id, coachId: coach.id }).onConflictDoNothing();
  const now = await getMyCoach(user.id);
  if (now?.id !== coach.id) return fail(`You already train with ${now?.name ?? "someone else"}. Leave them first.`);
  await getProfile(user.id);
  refresh();
  return { ok: true };
}

/** Routines and targets stay with the client as their own, without the schedule. Access ends at once. */
async function end(clientId: string, coachId: string) {
  await db.transaction(async (tx) => {
    const rows = await tx.delete(coaching).where(and(eq(coaching.clientId, clientId), eq(coaching.coachId, coachId))).returning({ id: coaching.clientId });
    if (rows.length) await tx.update(foodTarget).set({ coachId: null }).where(and(eq(foodTarget.userId, clientId), eq(foodTarget.coachId, coachId)));
    if (rows.length) await tx.update(plan).set({ coachId: null, sourceId: null, days: null, weeks: null, startsOn: null }).where(and(eq(plan.userId, clientId), eq(plan.coachId, coachId)));
  });
  refresh();
}
export async function leaveCoach(): Promise<Result> {
  const user = await requireUser(), coach = await getMyCoach(user.id);
  if (coach) await end(user.id, coach.id);
  return { ok: true };
}
export async function removeClient(id: string): Promise<Result> {
  const user = await requireUser();
  await end(String(id), user.id);
  redirect("/coach/clients");
}

export async function setShare(what: "food" | "weight", on: boolean): Promise<Result> {
  const user = await requireUser();
  await db.update(coaching).set(what === "food" ? { shareFood: on === true } : { shareWeight: on === true }).where(eq(coaching.clientId, user.id));
  revalidatePath("/coach");
  return { ok: true };
}

export async function setHidden(workoutId: string, hidden: boolean): Promise<Result> {
  const user = await requireUser();
  if (!isId(workoutId)) return fail("Workout not found.");
  await db.update(workout).set({ hidden: hidden === true }).where(and(eq(workout.id, workoutId), eq(workout.userId, user.id)));
  refresh();
  return { ok: true };
}

export async function resetCode(): Promise<Result> {
  const user = await requireUser();
  await db.update(socialProfile).set({ code: newCode() }).where(eq(socialProfile.userId, user.id));
  revalidatePath("/coach/invite");
  return { ok: true };
}

/** Called once a list is on screen. It leaves the page alone, so new items stay marked while you read. */
export async function markSeen(list: "coach" | "clients") {
  const user = await requireUser();
  await db.update(socialProfile).set(list === "coach" ? { seenAt: new Date() } : { clientsSeenAt: new Date() }).where(eq(socialProfile.userId, user.id));
}

const assignment = z.object({
  planId: z.uuid(), clientIds: z.array(z.string().max(100)).min(1).max(100), note: z.string().trim().max(500),
  schedule: z.object({
    days: z.array(z.number().int().min(1).max(7)).min(1).max(7), weeks: z.number().int().min(1).max(MAX_WEEKS),
    startsOn: z.string().refine((d) => isDay(d) && Math.abs(Date.parse(d) - Date.now()) < 400 * 864e5),
  }).nullable(),
});
/** Copies one of the coach's routines to clients, for certain days and weeks if wanted. Sending it again updates their copies. */
export async function assignRoutine(input: z.input<typeof assignment>): Promise<Result> {
  const user = await requireUser();
  const parsed = assignment.safeParse(input);
  if (!parsed.success) return fail(`Check the form. Pick at least one client, and keep it to ${MAX_WEEKS} weeks and 500 characters.`);
  const { planId, note, schedule } = parsed.data, ids = [...new Set(parsed.data.clientIds)].sort();
  const source = await getPlan(user.id, planId);
  if (!source?.exercises.length) return fail("Pick one of your routines.");
  const values = {
    name: source.name, coachId: user.id, coachNote: note || null, sentAt: new Date(), updatedAt: new Date(),
    days: schedule && [...new Set(schedule.days)].sort(), weeks: schedule && schedule.weeks, startsOn: schedule && schedule.startsOn,
  };
  // Everyone gets it or nobody does.
  const problem = await db.transaction(async (tx) => {
    // Holds the pairings still, so a client who leaves right now can't be sent anything.
    const pairs = await tx.select({ id: coaching.clientId }).from(coaching).where(and(inArray(coaching.clientId, ids), eq(coaching.coachId, user.id))).orderBy(coaching.clientId).for("update");
    if (pairs.length < ids.length) return ids.length === 1 ? "This person is no longer your client." : "Someone you picked is no longer your client. Nothing was sent. Reload the page and try again.";
    const others = await tx.select({ id: plan.userId, n: count() }).from(plan)
      .where(and(inArray(plan.userId, ids), eq(plan.coachId, user.id), or(isNull(plan.sourceId), ne(plan.sourceId, source.id)))).groupBy(plan.userId);
    if (others.some((o) => o.n >= 50)) return "A client you picked already has 50 routines from you. Take one back first. Nothing was sent.";
    for (const clientId of ids) {
      const [row] = await tx.insert(plan).values({ ...values, userId: clientId, sourceId: source.id })
        .onConflictDoUpdate({ target: [plan.userId, plan.sourceId], set: values }).returning({ id: plan.id });
      await tx.delete(planExercise).where(eq(planExercise.planId, row.id));
      await tx.insert(planExercise).values(source.exercises.map(({ slug, position, sets, reps, restSeconds }) => ({ planId: row.id, slug, position, sets, reps, restSeconds })));
    }
    return null;
  });
  if (problem) return fail(problem);
  refresh();
  return { ok: true };
}
export async function takeBackRoutine(planId: string): Promise<Result> {
  const user = await requireUser();
  if (isId(planId)) await db.delete(plan).where(and(eq(plan.id, planId), eq(plan.coachId, user.id)));
  refresh();
  return { ok: true };
}

/** Sets a client's daily calories and macros. Only while they share their food. */
export async function setClientTargets(clientId: string, input: Macros): Promise<Result> {
  const user = await requireUser();
  const t = targetsInput.safeParse(input);
  if (!t.success) return fail(TARGETS_ERROR);
  const saved = await db.transaction(async (tx) => {
    // Holds the switch still, so targets can't land after the client turns sharing off.
    const [open] = await tx.select({ id: coaching.clientId }).from(coaching)
      .where(and(eq(coaching.clientId, String(clientId)), eq(coaching.coachId, user.id), eq(coaching.shareFood, true))).for("update");
    if (!open) return false;
    const values = { ...t.data, coachId: user.id, setAt: new Date() };
    await tx.insert(foodTarget).values({ ...values, userId: open.id }).onConflictDoUpdate({ target: foodTarget.userId, set: values });
    return true;
  });
  if (!saved) return fail("This client doesn't share their food with you any more.");
  refresh();
  return { ok: true };
}

/** Only the coach likes workouts. */
export async function setLike(workoutId: string, on: boolean): Promise<Result> {
  const user = await requireUser();
  const w = await getClientWorkout(user.id, String(workoutId));
  if (!w) return fail(gone);
  if (on === true) await db.insert(workoutLike).values({ workoutId: w.id, userId: user.id }).onConflictDoNothing();
  else await db.delete(workoutLike).where(and(eq(workoutLike.workoutId, w.id), eq(workoutLike.userId, user.id)));
  return { ok: true };
}

/** The coach comments on a client's workout, and the client answers on their own. */
export async function addComment(workoutId: string, input: string): Promise<Result> {
  const user = await requireUser();
  const text = z.string().trim().min(1).max(500).safeParse(input);
  if (!text.success) return fail("Write something first, up to 500 characters.");
  if (!isId(workoutId)) return fail(gone);
  if (!(await getClientWorkout(user.id, workoutId))) {
    const [own] = await db.select({ id: workout.id }).from(workout).where(and(eq(workout.id, workoutId), eq(workout.userId, user.id)));
    if (!own) return fail(gone);
    if (!(await getMyCoach(user.id))) return fail("You don't have a coach right now.");
  }
  const [{ n }] = await db.select({ n: count() }).from(workoutComment).where(and(eq(workoutComment.userId, user.id), gt(workoutComment.createdAt, new Date(Date.now() - 10 * 60000))));
  if (n >= 60) return fail("That's a lot of comments. Wait a few minutes, then try again.");
  await db.insert(workoutComment).values({ workoutId, userId: user.id, text: text.data });
  revalidatePath(`/workout/${workoutId}`);
  return { ok: true };
}

/** You can delete your own comments, and any comment on your own workout. */
export async function deleteComment(id: string): Promise<Result> {
  const user = await requireUser();
  if (!z.uuid().safeParse(id).success) return fail("Comment not found.");
  const mine = db.select({ id: workout.id }).from(workout).where(eq(workout.userId, user.id));
  const [row] = await db.delete(workoutComment).where(and(eq(workoutComment.id, id), or(eq(workoutComment.userId, user.id), inArray(workoutComment.workoutId, mine)))).returning({ workoutId: workoutComment.workoutId });
  if (row) revalidatePath(`/workout/${row.workoutId}`);
  return { ok: true };
}
