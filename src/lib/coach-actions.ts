"use server";
import { and, count, eq, gt, inArray, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { requireUser } from "./auth";
import { endCoaching, getCoachByCode, getMyCoach, getProfile } from "./coach-queries";
import type { Result } from "./coaching";
import { db } from "./db";
import { updateNotion, updateNotionOf } from "./notion";
import { pushToCoach, tellCoach } from "./push";
import { coaching, departure, socialProfile, workout, workoutComment } from "./schema";

const fail = (error: string): Result => ({ ok: false, error });
const refresh = () => revalidatePath("/", "layout");
const isId = (id: string) => z.uuid().safeParse(id).success;

/** The client joins by their own choice, so the coach sees nothing until they do. */
export async function joinCoach(code: string): Promise<Result> {
  const user = await requireUser();
  const coach = await getCoachByCode(String(code));
  if (!coach) return fail("This link no longer works. Ask your coach for a new one.");
  if (coach.id === user.id) return fail("This is your own link.");
  const [joined] = await db.insert(coaching).values({ clientId: user.id, coachId: coach.id }).onConflictDoNothing().returning({ id: coaching.clientId });
  const now = await getMyCoach(user.id);
  if (now?.id !== coach.id) return fail(`You already train with ${now?.name ?? "someone else"}. Leave them first.`);
  await getProfile(user.id);
  if (joined) tellCoach(user.id, "people", () => ({ title: `${user.name} is now your client`, body: "Send them their first routine.", path: `/clients/${user.id}`, tag: `person-${user.id}` }));
  if (joined) updateNotion(coach.id);
  refresh();
  return { ok: true };
}

export async function leaveCoach(): Promise<Result> {
  const user = await requireUser(), coach = await getMyCoach(user.id);
  if (coach && await endCoaching(user.id, coach.id)) {
    await db.insert(departure).values({ clientId: user.id, coachId: coach.id }).onConflictDoUpdate({ target: [departure.coachId, departure.clientId], set: { createdAt: new Date() } });
    after(() => pushToCoach(coach.id, "people", { title: `${user.name} stopped training with you`, body: "They keep the routines you sent.", path: "/notifications", tag: `person-${user.id}` }).catch((e: Error) => console.error("Coach not notified", e.message)));
    updateNotion(coach.id);
  }
  refresh();
  return { ok: true };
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
  updateNotionOf(user.id);
  refresh();
  return { ok: true };
}

/** Called once the page is on screen. It leaves the page alone, so new items stay marked while you read. */
export async function markSeen() {
  const user = await requireUser();
  await db.update(socialProfile).set({ seenAt: new Date() }).where(eq(socialProfile.userId, user.id));
}

/** Answers the coach on your own workout. */
export async function addComment(workoutId: string, input: string): Promise<Result> {
  const user = await requireUser();
  const text = z.string().trim().min(1).max(500).safeParse(input);
  if (!text.success) return fail("Write something first, up to 500 characters.");
  if (!isId(workoutId)) return fail("Workout not found.");
  const [own] = await db.select({ id: workout.id, name: workout.name, hidden: workout.hidden }).from(workout).where(and(eq(workout.id, workoutId), eq(workout.userId, user.id)));
  if (!own) return fail("Workout not found.");
  if (!(await getMyCoach(user.id))) return fail("You don't have a coach right now.");
  const [{ n }] = await db.select({ n: count() }).from(workoutComment).where(and(eq(workoutComment.userId, user.id), gt(workoutComment.createdAt, new Date(Date.now() - 10 * 60000))));
  if (n >= 60) return fail("That's a lot of comments. Wait a few minutes, then try again.");
  await db.insert(workoutComment).values({ workoutId, userId: user.id, text: text.data });
  if (!own.hidden) tellCoach(user.id, "comment", () => ({ title: `${user.name} commented on ${own.name}`, body: text.data, path: `/workout/${workoutId}#comments`, tag: `comment-${workoutId}` }));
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
