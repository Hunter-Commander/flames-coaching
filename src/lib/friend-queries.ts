import "server-only";
import { randomInt } from "node:crypto";
import { and, asc, count, desc, eq, gt, inArray, isNotNull, isNull, lt, ne, or, sql } from "drizzle-orm";
import { db } from "./db";
import { pairOf, type Activity, type Comment, type FeedItem, type Person, type Standing } from "./friends";
import { friendship, socialProfile, user, workout, workoutComment, workoutLike, workoutSet } from "./schema";

const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const LETTERS = "abcdefghjkmnpqrstuvwxyz23456789";
export const newCode = () => Array.from({ length: 14 }, () => LETTERS[randomInt(LETTERS.length)]).join("");

export async function getProfile(userId: string) {
  const find = () => db.query.socialProfile.findFirst({ where: eq(socialProfile.userId, userId) });
  const known = await find();
  if (known) return known;
  await db.insert(socialProfile).values({ userId, code: newCode() }).onConflictDoNothing();
  return (await find())!;
}

export async function getPersonByCode(code: string): Promise<Person | undefined> {
  const [row] = await db.select({ id: user.id, name: user.name }).from(socialProfile)
    .innerJoin(user, eq(user.id, socialProfile.userId)).where(eq(socialProfile.code, code)).limit(1);
  return row;
}

export async function getStanding(me: string, other: string): Promise<Standing> {
  if (me === other) return "self";
  const { a, b } = pairOf(me, other);
  const row = await db.query.friendship.findFirst({ where: and(eq(friendship.a, a), eq(friendship.b, b)) });
  return !row ? "none" : row.acceptedAt ? "friends" : row.requestedBy === me ? "sent" : "received";
}

/** Friends by name, plus requests waiting in each direction. */
export async function getPeople(me: string) {
  const other = sql<string>`case when ${friendship.a} = ${me} then ${friendship.b} else ${friendship.a} end`;
  const rows = await db.select({ id: user.id, name: user.name, by: friendship.requestedBy, at: friendship.acceptedAt }).from(friendship)
    .innerJoin(user, eq(user.id, other)).where(or(eq(friendship.a, me), eq(friendship.b, me))).orderBy(asc(user.name));
  const pick = (test: (r: (typeof rows)[number]) => boolean): Person[] => rows.filter(test).map(({ id, name }) => ({ id, name }));
  return { friends: pick((r) => !!r.at), received: pick((r) => !r.at && r.by !== me), sent: pick((r) => !r.at && r.by === me) };
}

/** The one rule for who may see a workout. Everything that shows or touches someone's workout goes through it. */
const visibleTo = (me: string) => and(isNotNull(workout.finishedAt), or(
  eq(workout.userId, me),
  and(
    eq(workout.hidden, false),
    sql`not exists (select 1 from ${socialProfile} where ${socialProfile.userId} = ${workout.userId} and not ${socialProfile.sharing})`,
    sql`exists (select 1 from ${friendship} where ${friendship.acceptedAt} is not null and (
      (${friendship.a} = ${me} and ${friendship.b} = ${workout.userId}) or (${friendship.b} = ${me} and ${friendship.a} = ${workout.userId})))`,
  ),
));

export async function getVisibleWorkout(me: string, id: string) {
  if (!uuid.test(id)) return undefined;
  const [row] = await db.select({ id: workout.id, owner: { id: user.id, name: user.name } }).from(workout)
    .innerJoin(user, eq(user.id, workout.userId)).where(and(eq(workout.id, id), visibleTo(me))).limit(1);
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
/** Finished workouts of this person and their friends, newest first. `more` is where the next page starts. */
export async function getFeed(me: string, opts: { before?: Date; who?: string } = {}): Promise<{ items: FeedItem[]; more: Date | null }> {
  const work = ne(workoutSet.kind, "warmup");
  const rows = await db.select({
    id: workout.id, name: workout.name, startedAt: workout.startedAt, hidden: workout.hidden, owner: { id: user.id, name: user.name },
    finishedAt: sql<Date>`${workout.finishedAt}`.mapWith(workout.finishedAt), sets: count(workoutSet.id),
    volume: sql<number>`coalesce(sum(${workoutSet.weight} * ${workoutSet.reps}), 0)`.mapWith(Number),
  }).from(workout).innerJoin(user, eq(user.id, workout.userId)).leftJoin(workoutSet, and(eq(workoutSet.workoutId, workout.id), work))
    .where(and(visibleTo(me), opts.who ? eq(workout.userId, opts.who) : undefined, opts.before ? lt(workout.finishedAt, opts.before) : undefined))
    .groupBy(workout.id, user.id).orderBy(desc(workout.finishedAt)).limit(FEED_PAGE + 1);
  const page = rows.slice(0, FEED_PAGE), ids = page.map((r) => r.id);
  if (!ids.length) return { items: [], more: null };
  const [records, likes, comments] = await Promise.all([
    countRecords(ids),
    db.select({ id: workoutLike.workoutId, n: count(), mine: sql<boolean>`bool_or(${workoutLike.userId} = ${me})` }).from(workoutLike).where(inArray(workoutLike.workoutId, ids)).groupBy(workoutLike.workoutId),
    db.select({ id: workoutComment.workoutId, n: count() }).from(workoutComment).where(inArray(workoutComment.workoutId, ids)).groupBy(workoutComment.workoutId),
  ]);
  return {
    items: page.map((r) => {
      const l = likes.find((x) => x.id === r.id);
      return { ...r, records: records[r.id] ?? 0, likes: l?.n ?? 0, liked: !!l?.mine, comments: comments.find((x) => x.id === r.id)?.n ?? 0 };
    }),
    more: rows.length > FEED_PAGE ? page.at(-1)!.finishedAt : null,
  };
}

/** Likes and comments on one workout. Check getVisibleWorkout first. */
export async function getReactions(workoutId: string): Promise<{ likes: Person[]; comments: Comment[] }> {
  const person = { id: user.id, name: user.name };
  const [likes, comments] = await Promise.all([
    db.select(person).from(workoutLike).innerJoin(user, eq(user.id, workoutLike.userId)).where(eq(workoutLike.workoutId, workoutId)).orderBy(asc(workoutLike.createdAt)),
    db.select({ id: workoutComment.id, text: workoutComment.text, createdAt: workoutComment.createdAt, person }).from(workoutComment)
      .innerJoin(user, eq(user.id, workoutComment.userId)).where(eq(workoutComment.workoutId, workoutId)).orderBy(desc(workoutComment.createdAt)).limit(200),
  ]);
  return { likes, comments: comments.reverse() };
}

/** What friends did on this person's workouts in the last two weeks. */
export async function getActivity(me: string, seenAt: Date): Promise<Activity[]> {
  const since = new Date(Date.now() - 14 * 864e5), base = { person: { id: user.id, name: user.name }, workoutId: workout.id, workoutName: workout.name };
  const [likes, comments] = await Promise.all([
    db.select({ ...base, createdAt: workoutLike.createdAt }).from(workoutLike).innerJoin(workout, eq(workout.id, workoutLike.workoutId)).innerJoin(user, eq(user.id, workoutLike.userId))
      .where(and(eq(workout.userId, me), ne(workoutLike.userId, me), gt(workoutLike.createdAt, since))).orderBy(desc(workoutLike.createdAt)).limit(5),
    db.select({ ...base, id: workoutComment.id, text: workoutComment.text, createdAt: workoutComment.createdAt }).from(workoutComment).innerJoin(workout, eq(workout.id, workoutComment.workoutId)).innerJoin(user, eq(user.id, workoutComment.userId))
      .where(and(eq(workout.userId, me), ne(workoutComment.userId, me), gt(workoutComment.createdAt, since))).orderBy(desc(workoutComment.createdAt)).limit(5),
  ]);
  return [...likes.map((l) => ({ ...l, id: `${l.workoutId}:${l.person.id}`, text: null })), ...comments]
    .sort((x, y) => +y.createdAt - +x.createdAt).slice(0, 5).map((x) => ({ ...x, isNew: x.createdAt > seenAt }));
}

/** Numbers for the badge in the header. */
export async function getNews(me: string): Promise<{ requests: number; activity: number }> {
  const seen = sql`coalesce((select ${socialProfile.seenAt} from ${socialProfile} where ${socialProfile.userId} = ${me}), now())`;
  const [[r], [l], [c]] = await Promise.all([
    db.select({ n: count() }).from(friendship).where(and(or(eq(friendship.a, me), eq(friendship.b, me)), isNull(friendship.acceptedAt), ne(friendship.requestedBy, me))),
    db.select({ n: count() }).from(workoutLike).innerJoin(workout, eq(workout.id, workoutLike.workoutId)).where(and(eq(workout.userId, me), ne(workoutLike.userId, me), gt(workoutLike.createdAt, seen))),
    db.select({ n: count() }).from(workoutComment).innerJoin(workout, eq(workout.id, workoutComment.workoutId)).where(and(eq(workout.userId, me), ne(workoutComment.userId, me), gt(workoutComment.createdAt, seen))),
  ]);
  return { requests: r.n, activity: l.n + c.n };
}
