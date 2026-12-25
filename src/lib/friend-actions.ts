"use server";
import { and, count, eq, gt, inArray, isNull, ne, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { savePlan } from "./actions";
import { requireUser } from "./auth";
import { db } from "./db";
import { getExercise } from "./exercises";
import { getPersonByCode, getProfile, getVisibleWorkout, newCode } from "./friend-queries";
import { pairOf, type Result } from "./friends";
import { friendship, socialProfile, workout, workoutComment, workoutLike } from "./schema";

const fail = (error: string): Result => ({ ok: false, error });
const refresh = () => revalidatePath("/", "layout");
const pair = (me: string, other: string) => { const { a, b } = pairOf(me, String(other)); return and(eq(friendship.a, a), eq(friendship.b, b)); };
const gone = "This workout isn't shared with you any more.";

/** Asks the owner of an invite link to be friends. If they already asked you, that settles it. */
export async function requestFriend(code: string): Promise<Result> {
  const user = await requireUser();
  const other = await getPersonByCode(String(code));
  if (!other) return fail("This link no longer works. Ask your friend for a new one.");
  if (other.id === user.id) return fail("This is your own link. Send it to a friend.");
  const [{ n }] = await db.select({ n: count() }).from(friendship).where(or(eq(friendship.a, user.id), eq(friendship.b, user.id)));
  if (n >= 500) return fail("You've reached the limit of 500 friends and requests.");
  await db.insert(friendship).values({ ...pairOf(user.id, other.id), requestedBy: user.id }).onConflictDoNothing();
  await db.update(friendship).set({ acceptedAt: new Date() }).where(and(pair(user.id, other.id), ne(friendship.requestedBy, user.id), isNull(friendship.acceptedAt)));
  refresh();
  return { ok: true };
}

export async function acceptFriend(id: string): Promise<Result> {
  const user = await requireUser();
  const rows = await db.update(friendship).set({ acceptedAt: new Date() })
    .where(and(pair(user.id, id), ne(friendship.requestedBy, user.id), isNull(friendship.acceptedAt))).returning({ a: friendship.a });
  refresh();
  return rows.length ? { ok: true } : fail("This request was withdrawn.");
}

/** Declines, withdraws or ends a friendship, and clears what the two left on each other's workouts. */
export async function removeFriend(id: string): Promise<Result> {
  const user = await requireUser(), other = String(id);
  await db.transaction(async (tx) => {
    const gone = await tx.delete(friendship).where(pair(user.id, other)).returning({ a: friendship.a });
    if (!gone.length) return;
    for (const [by, owner] of [[user.id, other], [other, user.id]]) {
      const theirs = tx.select({ id: workout.id }).from(workout).where(eq(workout.userId, owner));
      await tx.delete(workoutLike).where(and(eq(workoutLike.userId, by), inArray(workoutLike.workoutId, theirs)));
      await tx.delete(workoutComment).where(and(eq(workoutComment.userId, by), inArray(workoutComment.workoutId, theirs)));
    }
  });
  refresh();
  return { ok: true };
}

export async function resetCode(): Promise<Result> {
  const user = await requireUser();
  await getProfile(user.id);
  await db.update(socialProfile).set({ code: newCode() }).where(eq(socialProfile.userId, user.id));
  revalidatePath("/friends/people");
  return { ok: true };
}

export async function setSharing(sharing: boolean): Promise<Result> {
  const user = await requireUser();
  await getProfile(user.id);
  await db.update(socialProfile).set({ sharing: sharing === true }).where(eq(socialProfile.userId, user.id));
  refresh();
  return { ok: true };
}

export async function setHidden(workoutId: string, hidden: boolean): Promise<Result> {
  const user = await requireUser();
  if (!z.uuid().safeParse(workoutId).success) return fail("Workout not found.");
  await db.update(workout).set({ hidden: hidden === true }).where(and(eq(workout.id, workoutId), eq(workout.userId, user.id)));
  refresh();
  return { ok: true };
}

/** Called once the activity list is on screen. It leaves the page alone, so new items stay marked while you read. */
export async function markSeen() {
  const user = await requireUser();
  await db.update(socialProfile).set({ seenAt: new Date() }).where(eq(socialProfile.userId, user.id));
}

export async function setLike(workoutId: string, on: boolean): Promise<Result> {
  const user = await requireUser();
  const w = await getVisibleWorkout(user.id, String(workoutId));
  if (!w) return fail(gone);
  if (on === true) await db.insert(workoutLike).values({ workoutId: w.id, userId: user.id }).onConflictDoNothing();
  else await db.delete(workoutLike).where(and(eq(workoutLike.workoutId, w.id), eq(workoutLike.userId, user.id)));
  return { ok: true };
}

export async function addComment(workoutId: string, input: string): Promise<Result> {
  const user = await requireUser();
  const text = z.string().trim().min(1).max(500).safeParse(input);
  if (!text.success) return fail("Write something first, up to 500 characters.");
  const w = await getVisibleWorkout(user.id, String(workoutId));
  if (!w) return fail(gone);
  const [{ n }] = await db.select({ n: count() }).from(workoutComment).where(and(eq(workoutComment.userId, user.id), gt(workoutComment.createdAt, new Date(Date.now() - 10 * 60000))));
  if (n >= 30) return fail("That's a lot of comments. Wait a few minutes, then try again.");
  await db.insert(workoutComment).values({ workoutId: w.id, userId: user.id, text: text.data });
  revalidatePath(`/workout/${w.id}`);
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

/** Saves a friend's workout as a routine of your own, without their weights. */
export async function copyWorkout(id: string): Promise<Result> {
  const user = await requireUser();
  const w = await getVisibleWorkout(user.id, String(id));
  if (!w) return fail(gone);
  const items = new Map<number, { slug: string; sets: number; reps: number; restSeconds: number }>();
  for (const s of w.sets) {
    if (s.kind === "warmup" || !getExercise(s.slug)) continue;
    const item = items.get(s.exercisePosition);
    if (item) item.sets = Math.min(20, item.sets + 1);
    else items.set(s.exercisePosition, { slug: s.slug, sets: 1, reps: Math.min(100, Math.max(1, s.reps)), restSeconds: s.restSeconds });
  }
  return savePlan(null, { name: w.name.slice(0, 80), items: [...items.values()].slice(0, 30) });
}
