"use server";
import { and, count, eq, gt, inArray, isNull, ne, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { stillFits } from "@/lib/check-in";
import { endCoaching, getProfile, newCode } from "@/lib/coach-queries";
import type { Result } from "@/lib/coaching";
import { db } from "@/lib/db";
import type { Macros } from "@/lib/food";
import { forClient } from "@/lib/plan-sets";
import { getPlan } from "@/lib/queries";
import { MAX_WEEKS } from "@/lib/schedule";
import { scheduleInput } from "@/lib/schedule-input";
import { checkIn, coaching, foodTarget, plan, planExercise, socialProfile, workoutComment, workoutLike } from "@/lib/schema";
import { TARGETS_ERROR, targetsInput } from "@/lib/targets";
import { getClientWorkout } from "./queries";

const fail = (error: string): Result => ({ ok: false, error });
const refresh = () => revalidatePath("/", "layout");
const isId = (id: string) => z.uuid().safeParse(id).success;
const gone = "You can't see this workout any more.";

/** Always a choice of its own, so an ordinary account never turns into a coach by signing in. */
export async function turnOnCoaching() {
  const user = await requireUser();
  await getProfile(user.id);
  await db.update(socialProfile).set({ coaching: true }).where(eq(socialProfile.userId, user.id));
}
export async function startCoaching() {
  await turnOnCoaching();
  refresh();
  redirect("/clients");
}
export async function stopCoaching(): Promise<Result> {
  const user = await requireUser();
  const [{ n }] = await db.select({ n: count() }).from(coaching).where(eq(coaching.coachId, user.id));
  if (n) return fail("Remove your clients first.");
  await db.update(socialProfile).set({ coaching: false }).where(eq(socialProfile.userId, user.id));
  refresh();
  redirect("/set-up");
}

export async function removeClient(id: string): Promise<Result> {
  const user = await requireUser();
  await endCoaching(String(id), user.id);
  refresh();
  redirect("/clients");
}

export async function resetCode(): Promise<Result> {
  const user = await requireUser();
  await db.update(socialProfile).set({ code: newCode() }).where(eq(socialProfile.userId, user.id));
  refresh();
  return { ok: true };
}

/** Called once the list is on screen. It leaves the page alone, so new items stay marked while you read. */
export async function markSeen() {
  const user = await requireUser();
  await db.update(socialProfile).set({ clientsSeenAt: new Date() }).where(eq(socialProfile.userId, user.id));
}

const assignment = z.object({
  planId: z.uuid(), clientIds: z.array(z.string().max(100)).min(1).max(100), note: z.string().trim().max(500),
  schedule: scheduleInput,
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
    days: schedule && schedule.days, weeks: schedule && schedule.weeks, startsOn: schedule && schedule.startsOn,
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
      await tx.insert(planExercise).values(source.exercises.map((e) => ({ planId: row.id, slug: e.slug, position: e.position, linked: e.linked, ...forClient(e) })));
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

const answer = z.object({ id: z.uuid(), decision: z.enum(["took", "kept"]).nullable(), reply: z.string().trim().max(500) });
/** Answers a check-in: a message, a decision on the suggested calories, or both. A second answer changes only what it holds. */
export async function answerCheckIn(input: z.input<typeof answer>): Promise<Result> {
  const user = await requireUser(), read = answer.safeParse(input);
  if (!read.success) return fail("Keep your message under 500 characters.");
  const { id, decision, reply } = read.data;
  if (!decision && !reply) return fail("Write a message first.");
  const problem = await db.transaction(async (tx) => {
    const [row] = await tx.select({ client: checkIn.userId, advice: checkIn.advice, decision: checkIn.decision, food: coaching.shareFood }).from(checkIn)
      .innerJoin(coaching, and(eq(coaching.clientId, checkIn.userId), eq(coaching.coachId, user.id)))
      .where(and(eq(checkIn.id, id), eq(checkIn.sentTo, user.id))).for("update");
    if (!row) return "You can't see this check-in any more.";
    if (decision) {
      if (!row.food) return "This client doesn't share their food with you any more.";
      const [now] = await tx.select().from(foodTarget).where(eq(foodTarget.userId, row.client)).for("update");
      if (row.decision || !stillFits(row.advice, now ?? null)) return "The targets have changed since this check-in. Reload the page.";
      if (decision === "took") await tx.update(foodTarget).set({ ...row.advice.to, coachId: user.id, setAt: new Date() }).where(eq(foodTarget.userId, row.client));
    }
    await tx.update(checkIn).set({ answeredAt: new Date(), ...(decision && { decision }), ...(reply && { reply }) }).where(eq(checkIn.id, id));
    return null;
  });
  if (problem) return fail(problem);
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

/** Clients answer in Flames Coaching. */
export async function commentOnClient(workoutId: string, input: string): Promise<Result> {
  const user = await requireUser();
  const text = z.string().trim().min(1).max(500).safeParse(input);
  if (!text.success) return fail("Write something first, up to 500 characters.");
  if (!(await getClientWorkout(user.id, String(workoutId)))) return fail(gone);
  const [{ n }] = await db.select({ n: count() }).from(workoutComment).where(and(eq(workoutComment.userId, user.id), gt(workoutComment.createdAt, new Date(Date.now() - 10 * 60000))));
  if (n >= 60) return fail("That's a lot of comments. Wait a few minutes, then try again.");
  await db.insert(workoutComment).values({ workoutId, userId: user.id, text: text.data });
  revalidatePath(`/workout/${workoutId}`);
  return { ok: true };
}
