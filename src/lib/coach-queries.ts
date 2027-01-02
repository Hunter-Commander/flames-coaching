import "server-only";
import { randomInt } from "node:crypto";
import { and, asc, count, desc, eq, gt, isNotNull, ne, or, sql } from "drizzle-orm";
import { db } from "./db";
import type { Activity, Coaching, Comment, Person, Standing } from "./coaching";
import { checkIn, coaching, foodTarget, intake, plan, socialProfile, user, workout, workoutComment, workoutLike } from "./schema";

const LETTERS = "abcdefghjkmnpqrstuvwxyz23456789";
export const newCode = () => Array.from({ length: 14 }, () => LETTERS[randomInt(LETTERS.length)]).join("");
const person = { id: user.id, name: user.name, image: user.image };

export async function getProfile(userId: string) {
  const find = () => db.query.socialProfile.findFirst({ where: eq(socialProfile.userId, userId) });
  const known = await find();
  if (known) return known;
  await db.insert(socialProfile).values({ userId, code: newCode() }).onConflictDoNothing();
  return (await find())!;
}

export async function getCoachByCode(code: string): Promise<Person | undefined> {
  const [row] = await db.select(person).from(socialProfile).innerJoin(user, eq(user.id, socialProfile.userId))
    .where(and(eq(socialProfile.code, code), socialProfile.coaching)).limit(1);
  return row;
}

const link = { ...person, since: coaching.createdAt, shareFood: coaching.shareFood, shareWeight: coaching.shareWeight };
export async function getMyCoach(me: string): Promise<Coaching | undefined> {
  const [row] = await db.select(link).from(coaching).innerJoin(user, eq(user.id, coaching.coachId)).where(eq(coaching.clientId, me)).limit(1);
  return row;
}
export async function getStanding(me: string, coachId: string): Promise<Standing> {
  if (me === coachId) return "self";
  const mine = await getMyCoach(me);
  return !mine ? "none" : mine.id === coachId ? "client" : "taken";
}

/** Likes and comments on one of your own workouts. Check that it's theirs before calling this. */
export async function getReactions(workoutId: string): Promise<{ likes: Person[]; comments: Comment[] }> {
  const [likes, comments] = await Promise.all([
    db.select(person).from(workoutLike).innerJoin(user, eq(user.id, workoutLike.userId)).where(eq(workoutLike.workoutId, workoutId)).orderBy(asc(workoutLike.createdAt)),
    db.select({ id: workoutComment.id, text: workoutComment.text, createdAt: workoutComment.createdAt, person }).from(workoutComment).innerJoin(user, eq(user.id, workoutComment.userId))
      .where(eq(workoutComment.workoutId, workoutId)).orderBy(desc(workoutComment.createdAt)).limit(200),
  ]);
  return { likes, comments: comments.reverse() };
}

const recent = () => new Date(Date.now() - 14 * 864e5);
const newest = (list: Omit<Activity, "isNew">[], seenAt: Date) => list.sort((x, y) => +y.createdAt - +x.createdAt).slice(0, 5).map((x) => ({ ...x, isNew: x.createdAt > seenAt }));
const about = { person, workoutId: workout.id, workoutName: workout.name };

/** What the coach did on this person's workouts in the last two weeks. */
export async function getFeedback(me: string, seenAt: Date): Promise<Activity[]> {
  const [likes, comments] = await Promise.all([
    db.select({ ...about, createdAt: workoutLike.createdAt }).from(workoutLike).innerJoin(workout, eq(workout.id, workoutLike.workoutId)).innerJoin(user, eq(user.id, workoutLike.userId))
      .where(and(eq(workout.userId, me), ne(workoutLike.userId, me), gt(workoutLike.createdAt, recent()))).orderBy(desc(workoutLike.createdAt)).limit(5),
    db.select({ ...about, id: workoutComment.id, text: workoutComment.text, createdAt: workoutComment.createdAt }).from(workoutComment).innerJoin(workout, eq(workout.id, workoutComment.workoutId)).innerJoin(user, eq(user.id, workoutComment.userId))
      .where(and(eq(workout.userId, me), ne(workoutComment.userId, me), gt(workoutComment.createdAt, recent()))).orderBy(desc(workoutComment.createdAt)).limit(5),
  ]);
  return newest([...likes.map((l) => ({ ...l, id: `${l.workoutId}:${l.person.id}`, text: null })), ...comments], seenAt);
}

/** The number on Coach in the header: what the coach did since you last looked. */
export async function getNews(me: string): Promise<number> {
  const seen = sql`coalesce((select ${socialProfile.seenAt} from ${socialProfile} where ${socialProfile.userId} = ${me}), now())`;
  const [[likes], [comments], [plans], [targets], [answers]] = await Promise.all([
    db.select({ n: count() }).from(workoutLike).innerJoin(workout, eq(workout.id, workoutLike.workoutId)).where(and(eq(workout.userId, me), ne(workoutLike.userId, me), gt(workoutLike.createdAt, seen))),
    db.select({ n: count() }).from(workoutComment).innerJoin(workout, eq(workout.id, workoutComment.workoutId)).where(and(eq(workout.userId, me), ne(workoutComment.userId, me), gt(workoutComment.createdAt, seen))),
    db.select({ n: count() }).from(plan).where(and(eq(plan.userId, me), isNotNull(plan.coachId), gt(plan.sentAt, seen))),
    db.select({ n: count() }).from(foodTarget).where(and(eq(foodTarget.userId, me), isNotNull(foodTarget.coachId), gt(foodTarget.setAt, seen))),
    // A change of targets is already counted above.
    db.select({ n: count() }).from(checkIn).where(and(eq(checkIn.userId, me), gt(checkIn.answeredAt, seen), or(isNotNull(checkIn.reply), eq(checkIn.decision, "kept")))),
  ]);
  return likes.n + comments.n + plans.n + targets.n + answers.n;
}

/** Routines and targets stay with the client as their own, without the schedule. Access ends at once. False if they weren't paired. */
export async function endCoaching(clientId: string, coachId: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    const rows = await tx.delete(coaching).where(and(eq(coaching.clientId, clientId), eq(coaching.coachId, coachId))).returning({ id: coaching.clientId });
    if (rows.length) await tx.update(intake).set({ share: false }).where(eq(intake.userId, clientId));
    if (rows.length) await tx.update(checkIn).set({ sentTo: null }).where(eq(checkIn.userId, clientId));
    if (rows.length) await tx.update(foodTarget).set({ coachId: null }).where(and(eq(foodTarget.userId, clientId), eq(foodTarget.coachId, coachId)));
    // What the coach made for them becomes an ordinary routine of the coach's, so it isn't lost.
    if (rows.length) await tx.update(plan).set({ forClientId: null }).where(and(eq(plan.userId, coachId), eq(plan.forClientId, clientId)));
    if (rows.length) await tx.update(plan).set({ coachId: null, sourceId: null, days: null, weeks: null, startsOn: null }).where(and(eq(plan.userId, clientId), eq(plan.coachId, coachId)));
    return rows.length > 0;
  });
}
