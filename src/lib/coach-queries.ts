import "server-only";
import { randomInt } from "node:crypto";
import { and, asc, count, desc, eq, gt, gte, inArray, isNotNull, lt, max, ne, or, sql } from "drizzle-orm";
import { db } from "./db";
import type { Activity, Client, Coaching, Comment, FeedItem, Person, Standing } from "./coaching";
import { coaching, foodTarget, plan, socialProfile, user, workout, workoutComment, workoutLike, workoutSet } from "./schema";

const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const LETTERS = "abcdefghjkmnpqrstuvwxyz23456789";
export const newCode = () => Array.from({ length: 14 }, () => LETTERS[randomInt(LETTERS.length)]).join("");
const person = { id: user.id, name: user.name };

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
/** One of this coach's clients, with what they chose to share. */
export async function getClient(me: string, id: string): Promise<Coaching | undefined> {
  const [row] = await db.select(link).from(coaching).innerJoin(user, eq(user.id, coaching.clientId)).where(and(eq(coaching.clientId, id), eq(coaching.coachId, me))).limit(1);
  return row;
}
export async function getStanding(me: string, coachId: string): Promise<Standing> {
  if (me === coachId) return "self";
  const mine = await getMyCoach(me);
  return !mine ? "none" : mine.id === coachId ? "client" : "taken";
}

export async function getClients(me: string): Promise<Client[]> {
  return db.select({
    ...person, since: coaching.createdAt, last: max(workout.finishedAt),
    week: sql<number>`count(${workout.id}) filter (where ${workout.finishedAt} > now() - interval '7 days')`.mapWith(Number),
  }).from(coaching).innerJoin(user, eq(user.id, coaching.clientId))
    .leftJoin(workout, and(eq(workout.userId, coaching.clientId), isNotNull(workout.finishedAt), eq(workout.hidden, false)))
    .where(eq(coaching.coachId, me)).groupBy(user.id, coaching.clientId).orderBy(asc(user.name));
}

/** The one rule for a coach's access. Everything that shows or touches a client's workout goes through it. */
const coachedBy = (me: string) => and(
  isNotNull(workout.finishedAt), eq(workout.hidden, false),
  sql`exists (select 1 from ${coaching} where ${coaching.clientId} = ${workout.userId} and ${coaching.coachId} = ${me})`,
);

/** A client's finished workout, for their coach. */
export async function getClientWorkout(me: string, id: string) {
  if (!uuid.test(id)) return undefined;
  const [row] = await db.select({ owner: person }).from(workout).innerJoin(user, eq(user.id, workout.userId)).where(and(eq(workout.id, id), coachedBy(me))).limit(1);
  if (!row) return undefined;
  const full = await db.query.workout.findFirst({
    where: eq(workout.id, id), with: { sets: { orderBy: [asc(workoutSet.exercisePosition), asc(workoutSet.position)] } },
  });
  return full && { ...full, owner: row.owner };
}

/** Exercises per workout that beat everything the same person did before it. Matches isRecord in stats.ts. */
async function countRecords(ids: string[]): Promise<Record<string, number>> {
  if (!ids.length) return {};
  const est = sql`case when s.reps <= 1 then s.weight * s.reps else s.weight * (1 + s.reps / 30.0) end`;
  const rows = await db.execute<{ id: string; n: number }>(sql`
    select cur.id, count(*)::int as n from (
      select w.id, w.user_id, w.started_at, s.slug, max(${est}) as est, max(s.weight) as weight, max(s.reps) as reps
      from workout w join workout_set s on s.workout_id = w.id
      where w.id in (${sql.join(ids.map((id) => sql`${id}::uuid`), sql`, `)}) and s.kind <> 'warmup' and s.reps > 0
      group by w.id, s.slug
    ) cur join lateral (
      select max(${est}) as est, max(s.reps) as reps from workout w join workout_set s on s.workout_id = w.id
      where w.user_id = cur.user_id and s.slug = cur.slug and w.finished_at is not null and w.started_at < cur.started_at and s.kind <> 'warmup'
    ) prev on prev.reps is not null
    where case when prev.est > 0 then cur.est > prev.est + 0.01 else cur.weight > 0 or cur.reps > prev.reps end
    group by cur.id`);
  return Object.fromEntries([...rows].map((r) => [r.id, Number(r.n)]));
}

export const FEED_PAGE = 20;
/** Clients' finished workouts, newest first. `more` is where the next page starts. */
export async function getFeed(me: string, opts: { before?: Date; who?: string; seenAt?: Date } = {}): Promise<{ items: FeedItem[]; more: Date | null }> {
  const rows = await db.select({
    id: workout.id, name: workout.name, startedAt: workout.startedAt, owner: person, since: coaching.createdAt,
    finishedAt: sql<Date>`${workout.finishedAt}`.mapWith(workout.finishedAt), sets: count(workoutSet.id),
    volume: sql<number>`coalesce(sum(${workoutSet.weight} * ${workoutSet.reps}), 0)`.mapWith(Number),
  }).from(workout).innerJoin(user, eq(user.id, workout.userId)).innerJoin(coaching, eq(coaching.clientId, workout.userId))
    .leftJoin(workoutSet, and(eq(workoutSet.workoutId, workout.id), ne(workoutSet.kind, "warmup")))
    .where(and(coachedBy(me), opts.who ? eq(workout.userId, opts.who) : undefined, opts.before ? lt(workout.finishedAt, opts.before) : undefined))
    .groupBy(workout.id, user.id, coaching.clientId).orderBy(desc(workout.finishedAt)).limit(FEED_PAGE + 1);
  const page = rows.slice(0, FEED_PAGE), ids = page.map((r) => r.id);
  if (!ids.length) return { items: [], more: null };
  const [records, likes, comments] = await Promise.all([
    countRecords(ids),
    db.select({ id: workoutLike.workoutId }).from(workoutLike).where(and(inArray(workoutLike.workoutId, ids), eq(workoutLike.userId, me))),
    db.select({ id: workoutComment.workoutId, n: count() }).from(workoutComment).innerJoin(workout, eq(workout.id, workoutComment.workoutId)).innerJoin(coaching, eq(coaching.clientId, workout.userId))
      .where(and(inArray(workoutComment.workoutId, ids), or(gte(workoutComment.createdAt, coaching.createdAt), eq(workoutComment.userId, me)))).groupBy(workoutComment.workoutId),
  ]);
  return {
    items: page.map(({ since, ...r }) => ({
      ...r, records: records[r.id] ?? 0, liked: likes.some((l) => l.id === r.id), comments: comments.find((c) => c.id === r.id)?.n ?? 0,
      isNew: !!opts.seenAt && r.finishedAt > opts.seenAt && r.finishedAt > since,
    })),
    more: rows.length > FEED_PAGE ? page.at(-1)!.finishedAt : null,
  };
}

/** Likes and comments on one workout. A coach doesn't see what was said before they started. */
export async function getReactions(workoutId: string, coachView?: { me: string; since: Date }): Promise<{ likes: Person[]; comments: Comment[] }> {
  const [likes, comments] = await Promise.all([
    db.select(person).from(workoutLike).innerJoin(user, eq(user.id, workoutLike.userId))
      .where(and(eq(workoutLike.workoutId, workoutId), coachView ? eq(workoutLike.userId, coachView.me) : undefined)).orderBy(asc(workoutLike.createdAt)),
    db.select({ id: workoutComment.id, text: workoutComment.text, createdAt: workoutComment.createdAt, person }).from(workoutComment).innerJoin(user, eq(user.id, workoutComment.userId))
      .where(and(eq(workoutComment.workoutId, workoutId), coachView ? or(gte(workoutComment.createdAt, coachView.since), eq(workoutComment.userId, coachView.me)) : undefined))
      .orderBy(desc(workoutComment.createdAt)).limit(200),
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

/** Comments clients wrote since they joined. */
const clientComment = (me: string) => and(coachedBy(me), eq(workoutComment.userId, workout.userId),
  sql`${workoutComment.createdAt} >= (select ${coaching.createdAt} from ${coaching} where ${coaching.clientId} = ${workout.userId})`);
export async function getReplies(me: string, seenAt: Date): Promise<Activity[]> {
  const rows = await db.select({ ...about, id: workoutComment.id, text: workoutComment.text, createdAt: workoutComment.createdAt }).from(workoutComment)
    .innerJoin(workout, eq(workout.id, workoutComment.workoutId)).innerJoin(user, eq(user.id, workoutComment.userId))
    .where(and(clientComment(me), gt(workoutComment.createdAt, recent()))).orderBy(desc(workoutComment.createdAt)).limit(5);
  return newest(rows, seenAt);
}

/** Routines a coach sent to one client, with every time each was done. */
export async function getSentRoutines(me: string, clientId: string) {
  const [plans, done] = await Promise.all([
    db.select().from(plan).where(and(eq(plan.userId, clientId), eq(plan.coachId, me))).orderBy(desc(plan.sentAt)),
    db.select({ id: workout.planId, at: workout.startedAt }).from(workout).where(and(eq(workout.userId, clientId), coachedBy(me), isNotNull(workout.planId))).orderBy(desc(workout.startedAt)),
  ]);
  return plans.map((p) => ({ ...p, times: done.filter((d) => d.id === p.id).map((d) => d.at) }));
}

/** Which clients already have which of the coach's routines, with the note and schedule. */
export async function getCopies(me: string) {
  const rows = await db.select({ clientId: plan.userId, sourceId: plan.sourceId, note: plan.coachNote, days: plan.days, weeks: plan.weeks, startsOn: plan.startsOn })
    .from(plan).where(and(eq(plan.coachId, me), isNotNull(plan.sourceId)));
  return rows.map((r) => ({ ...r, sourceId: r.sourceId! }));
}

/** Numbers for the badge in the header: things for a client, and things for a coach. */
export async function getNews(me: string): Promise<{ fromCoach: number; fromClients: number }> {
  const seen = (column: typeof socialProfile.seenAt | typeof socialProfile.clientsSeenAt) =>
    sql`coalesce((select ${column} from ${socialProfile} where ${socialProfile.userId} = ${me}), now())`;
  const mine = seen(socialProfile.seenAt), theirs = seen(socialProfile.clientsSeenAt);
  const [[likes], [comments], [plans], [targets], [clients], [workouts], [replies]] = await Promise.all([
    db.select({ n: count() }).from(workoutLike).innerJoin(workout, eq(workout.id, workoutLike.workoutId)).where(and(eq(workout.userId, me), ne(workoutLike.userId, me), gt(workoutLike.createdAt, mine))),
    db.select({ n: count() }).from(workoutComment).innerJoin(workout, eq(workout.id, workoutComment.workoutId)).where(and(eq(workout.userId, me), ne(workoutComment.userId, me), gt(workoutComment.createdAt, mine))),
    db.select({ n: count() }).from(plan).where(and(eq(plan.userId, me), isNotNull(plan.coachId), gt(plan.sentAt, mine))),
    db.select({ n: count() }).from(foodTarget).where(and(eq(foodTarget.userId, me), isNotNull(foodTarget.coachId), gt(foodTarget.setAt, mine))),
    db.select({ n: count() }).from(coaching).where(and(eq(coaching.coachId, me), gt(coaching.createdAt, theirs))),
    db.select({ n: count() }).from(workout).innerJoin(coaching, eq(coaching.clientId, workout.userId)).where(and(coachedBy(me), gt(workout.finishedAt, theirs), gt(workout.finishedAt, coaching.createdAt))),
    db.select({ n: count() }).from(workoutComment).innerJoin(workout, eq(workout.id, workoutComment.workoutId)).where(and(clientComment(me), gt(workoutComment.createdAt, theirs))),
  ]);
  return { fromCoach: likes.n + comments.n + plans.n + targets.n, fromClients: clients.n + workouts.n + replies.n };
}
