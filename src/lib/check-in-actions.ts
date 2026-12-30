"use server";
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "./auth";
import { advise, checkInInput, stillFits, type CheckInInput } from "./check-in";
import { getMyCoach } from "./coach-queries";
import type { Result } from "./coaching";
import { db } from "./db";
import { getFoodDays, getTargets } from "./food-queries";
import { getIntake } from "./intake-queries";
import { dayKey, getBodyWeights, getTimeZone } from "./queries";
import { tellCoach } from "./push";
import { bodyWeight, checkIn, checkInPhoto, coaching, foodTarget } from "./schema";
import { addDays, weekStart } from "./stats";

const fail = (error: string): Result => ({ ok: false, error });
const isId = (id: string) => z.uuid().safeParse(id).success;

/** Saves this week's check-in and the weight, and works out whether the calories still fit. Can be changed until the coach answers. */
export async function saveCheckIn(input: CheckInInput): Promise<Result> {
  const user = await requireUser(), read = checkInInput.safeParse(input);
  if (!read.success) return fail("Check your weight and answers, and keep the note under 500 characters.");
  const { kg, photo, send, note, ...feelings } = read.data;
  const jpeg = photo ? Buffer.from(photo.slice(photo.indexOf(",") + 1), "base64") : null;
  if (jpeg && !(jpeg[0] === 0xff && jpeg[1] === 0xd8 && jpeg[2] === 0xff)) return fail("That picture didn't work. Try another one.");

  const tz = await getTimeZone(), today = dayKey(new Date(), tz), week = weekStart(today);
  const [{ details }, target, weights, food, coach] = await Promise.all([getIntake(user.id), getTargets(user.id), getBodyWeights(user.id), getFoodDays(user.id, addDays(today, -14), addDays(today, -1)), getMyCoach(user.id)]);
  const advice = advise({ details, target, setDay: target?.setAt ? dayKey(target.setAt, tz) : null, weights: [...weights.filter((w) => w.day !== today), { day: today, weight: kg }], food, today });

  const saved = await db.transaction(async (tx) => {
    // Holds the pairing still, so it can't reach a coach they leave right now.
    const [pair] = send && coach ? await tx.select({ id: coaching.coachId }).from(coaching).where(and(eq(coaching.clientId, user.id), eq(coaching.coachId, coach.id))).for("update") : [];
    const [old] = await tx.select({ sentTo: checkIn.sentTo, sentAt: checkIn.sentAt }).from(checkIn).where(and(eq(checkIn.userId, user.id), eq(checkIn.week, week))).for("update");
    const again = !!pair && old?.sentTo === pair.id, sentAt = !pair ? null : again && old.sentAt ? old.sentAt : new Date();
    const values = { ...feelings, sentAt, kg, note: note || null, day: today, advice, sentTo: pair?.id ?? null, decision: null };
    const [row] = await tx.insert(checkIn).values({ ...values, userId: user.id, week })
      .onConflictDoUpdate({ target: [checkIn.userId, checkIn.week], set: values, setWhere: isNull(checkIn.answeredAt) }).returning({ id: checkIn.id });
    if (!row) return null;
    await tx.insert(bodyWeight).values({ userId: user.id, day: today, weight: kg }).onConflictDoUpdate({ target: [bodyWeight.userId, bodyWeight.day], set: { weight: kg } });
    if (jpeg) await tx.insert(checkInPhoto).values({ checkInId: row.id, jpeg }).onConflictDoUpdate({ target: checkInPhoto.checkInId, set: { jpeg } });
    else if (photo === null) await tx.delete(checkInPhoto).where(eq(checkInPhoto.checkInId, row.id));
    return { first: !!pair && !again };
  });
  if (!saved) return fail("Your coach already answered this week's check-in. The next one opens on Monday.");
  // No numbers in it: a notification can show on a locked phone.
  if (saved.first) tellCoach(user.id, "checkin", () => ({ title: `${user.name} sent a check-in`, body: "Waiting for your answer", path: `/clients/${user.id}#check-in`, tag: `checkin-${user.id}` }));
  revalidatePath("/", "layout");
  return { ok: true };
}

/** For people who decide on their own calories. When a coach has the check-in and may set targets, it's up to the coach. */
export async function decideAdvice(id: string, take: boolean): Promise<Result> {
  const user = await requireUser();
  if (!isId(id)) return fail("Check-in not found.");
  const coach = await getMyCoach(user.id);
  const problem = await db.transaction(async (tx) => {
    const [row] = await tx.select().from(checkIn).where(and(eq(checkIn.id, id), eq(checkIn.userId, user.id))).for("update");
    if (!row) return "Check-in not found.";
    if (coach?.shareFood && row.sentTo === coach.id) return `${coach.name} decides on this one.`;
    const [now] = await tx.select().from(foodTarget).where(eq(foodTarget.userId, user.id)).for("update");
    if (row.decision || !stillFits(row.advice, now ?? null)) return "Your targets have changed since this check-in.";
    if (take === true) await tx.update(foodTarget).set({ ...row.advice.to, coachId: null, setAt: new Date() }).where(eq(foodTarget.userId, user.id));
    await tx.update(checkIn).set({ decision: take === true ? "took" : "kept" }).where(eq(checkIn.id, id));
    return null;
  });
  if (problem) return fail(problem);
  revalidatePath("/", "layout");
  return { ok: true };
}

/** The picture goes with it. The weight stays in the body weight log. */
export async function deleteCheckIn(id: string): Promise<Result> {
  const user = await requireUser();
  if (isId(id)) await db.delete(checkIn).where(and(eq(checkIn.id, id), eq(checkIn.userId, user.id)));
  revalidatePath("/", "layout");
  return { ok: true };
}
