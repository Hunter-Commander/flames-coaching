import "server-only";
import { and, asc, count, countDistinct, desc, eq, gte, inArray, isNotNull, isNull, lt, max, ne, sql } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { db } from "./db";
import type { Best } from "./stats";
import { bodyWeight, exerciseNote, exerciseUnit, plan, planExercise, programRun, workout, workoutSet } from "./schema";
import type { Units } from "./units";

const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// Warm-up sets are left out of every total, record and suggestion.
const counts = ne(workoutSet.kind, "warmup");

/** Leaves out what a coach made for one client. That stays with the client. */
export const getPlans = (userId: string) => db.query.plan.findMany({
  where: and(eq(plan.userId, userId), isNull(plan.forClientId)), orderBy: desc(plan.updatedAt),
  with: { exercises: { orderBy: asc(planExercise.position) } },
});

export const getPlan = async (userId: string, id: string) => uuid.test(id)
  ? db.query.plan.findFirst({
      where: and(eq(plan.id, id), eq(plan.userId, userId)),
      with: { exercises: { orderBy: asc(planExercise.position) } },
    })
  : undefined;

export const getWorkout = async (userId: string, id: string) => uuid.test(id)
  ? db.query.workout.findFirst({
      where: and(eq(workout.id, id), eq(workout.userId, userId)),
      with: { sets: { orderBy: [asc(workoutSet.exercisePosition), asc(workoutSet.position)] } },
    })
  : undefined;

export const getActiveWorkout = (userId: string) =>
  db.query.workout.findFirst({ where: and(eq(workout.userId, userId), isNull(workout.finishedAt)) });

export function getHistory(userId: string, opts: { since?: Date; limit?: number; offset?: number } = {}) {
  return db.select({
    id: workout.id, name: workout.name, startedAt: workout.startedAt,
    finishedAt: sql<Date>`${workout.finishedAt}`.mapWith(workout.finishedAt),
    sets: count(workoutSet.id), exercises: countDistinct(workoutSet.slug),
    volume: sql<number>`coalesce(sum(${workoutSet.weight} * ${workoutSet.reps}), 0)`.mapWith(Number),
  }).from(workout).leftJoin(workoutSet, and(eq(workoutSet.workoutId, workout.id), counts))
    .where(and(eq(workout.userId, userId), isNotNull(workout.finishedAt),
      opts.since ? gte(workout.startedAt, opts.since) : undefined))
    .groupBy(workout.id).orderBy(desc(workout.startedAt)).limit(opts.limit ?? 100).offset(opts.offset ?? 0);
}

/** How many workouts are finished, and when the latest was. */
export async function getLogTotals(userId: string) {
  const [row] = await db.select({ n: count(), last: max(workout.startedAt) }).from(workout).where(and(eq(workout.userId, userId), isNotNull(workout.finishedAt)));
  return row;
}

export type LastSets = Record<string, { weight: number; reps: number }[]>;

/** What this person lifted the last time they did each exercise. */
export async function getLastSets(userId: string, slugs: string[]): Promise<LastSets> {
  if (!slugs.length) return {};
  const latest = db.selectDistinctOn([workoutSet.slug], { slug: workoutSet.slug, workoutId: workout.id })
    .from(workoutSet).innerJoin(workout, eq(workout.id, workoutSet.workoutId))
    .where(and(eq(workout.userId, userId), isNotNull(workout.finishedAt), counts, inArray(workoutSet.slug, slugs)))
    .orderBy(workoutSet.slug, desc(workout.startedAt)).as("latest");
  const rows = await db.select({ slug: workoutSet.slug, weight: workoutSet.weight, reps: workoutSet.reps })
    .from(workoutSet)
    .innerJoin(latest, and(eq(latest.workoutId, workoutSet.workoutId), eq(latest.slug, workoutSet.slug)))
    .where(counts)
    .orderBy(asc(workoutSet.exercisePosition), asc(workoutSet.position));
  const out: LastSets = {};
  for (const { slug, ...set } of rows) (out[slug] ??= []).push(set);
  return out;
}

/** Best estimated one-rep max (kg) and most reps per exercise, optionally only before a date. */
export async function getBests(userId: string, slugs: string[], before?: Date): Promise<Record<string, Best>> {
  if (!slugs.length) return {};
  const est = sql`case when ${workoutSet.reps} <= 1 then ${workoutSet.weight} * ${workoutSet.reps} else ${workoutSet.weight} * (1 + ${workoutSet.reps} / 30.0) end`;
  const rows = await db.select({
    slug: workoutSet.slug, max: sql<number>`max(${est})`.mapWith(Number), reps: sql<number>`max(${workoutSet.reps})`.mapWith(Number),
  }).from(workoutSet).innerJoin(workout, eq(workout.id, workoutSet.workoutId))
    .where(and(eq(workout.userId, userId), isNotNull(workout.finishedAt), counts, inArray(workoutSet.slug, slugs),
      before ? lt(workout.startedAt, before) : undefined))
    .groupBy(workoutSet.slug);
  return Object.fromEntries(rows.map(({ slug, ...best }) => [slug, best]));
}

/** Finished sets per exercise since a date. */
export const getSetCounts = (userId: string, since: Date) =>
  db.select({ slug: workoutSet.slug, sets: count(workoutSet.id) }).from(workoutSet)
    .innerJoin(workout, eq(workout.id, workoutSet.workoutId))
    .where(and(eq(workout.userId, userId), isNotNull(workout.finishedAt), counts, gte(workout.startedAt, since)))
    .groupBy(workoutSet.slug);

/** The program being followed, with the days trained so far. */
export async function getActiveRun(userId: string) {
  const run = await db.query.programRun.findFirst({ where: and(eq(programRun.userId, userId), isNull(programRun.endedAt)) });
  if (!run) return null;
  const trained = await db.select({
    week: workout.programWeek, day: workout.programDay, sets: count(workoutSet.id),
    volume: sql<number>`coalesce(sum(${workoutSet.weight} * ${workoutSet.reps}), 0)`.mapWith(Number),
  }).from(workout).leftJoin(workoutSet, and(eq(workoutSet.workoutId, workout.id), counts))
    .where(and(eq(workout.runId, run.id), isNotNull(workout.finishedAt))).groupBy(workout.id);
  return { ...run, trained };
}

export const getBodyWeights = (userId: string) => db.select({ id: bodyWeight.id, day: bodyWeight.day, weight: bodyWeight.weight })
  .from(bodyWeight).where(eq(bodyWeight.userId, userId)).orderBy(asc(bodyWeight.day));

export async function getNotes(userId: string, slugs: string[]): Promise<Record<string, string>> {
  if (!slugs.length) return {};
  const rows = await db.select().from(exerciseNote).where(and(eq(exerciseNote.userId, userId), inArray(exerciseNote.slug, slugs)));
  return Object.fromEntries(rows.map((r) => [r.slug, r.note]));
}

export async function getUnits(userId: string): Promise<Units> {
  const rows = await db.select().from(exerciseUnit).where(eq(exerciseUnit.userId, userId));
  return Object.fromEntries(rows.map((r) => [r.slug, r.unit]));
}

/** Exercises in each of these workouts, in order, for the history cards. */
export async function getWorkoutLines(ids: string[]): Promise<Record<string, { slug: string; sets: number }[]>> {
  if (!ids.length) return {};
  const rows = await db.select({ id: workoutSet.workoutId, slug: workoutSet.slug, position: workoutSet.exercisePosition, sets: count(workoutSet.id) })
    .from(workoutSet).where(and(inArray(workoutSet.workoutId, ids), counts))
    .groupBy(workoutSet.workoutId, workoutSet.exercisePosition, workoutSet.slug).orderBy(asc(workoutSet.exercisePosition));
  const out: Record<string, { slug: string; sets: number }[]> = {};
  for (const { id, slug, sets } of rows) (out[id] ??= []).push({ slug, sets });
  return out;
}

/** When each plan was last trained. */
export async function getPlanDates(userId: string): Promise<Record<string, Date>> {
  const rows = await db.select({ id: workout.planId, at: max(workout.startedAt) }).from(workout)
    .where(and(eq(workout.userId, userId), isNotNull(workout.finishedAt), isNotNull(workout.planId))).groupBy(workout.planId);
  return Object.fromEntries(rows.map((r) => [r.id!, r.at!]));
}

/** Every time each of these plans was finished. */
export async function getPlanTimes(userId: string, ids: string[]): Promise<Record<string, Date[]>> {
  if (!ids.length) return {};
  const rows = await db.select({ id: workout.planId, at: workout.startedAt }).from(workout)
    .where(and(eq(workout.userId, userId), isNotNull(workout.finishedAt), inArray(workout.planId, ids)));
  const out: Record<string, Date[]> = {};
  for (const r of rows) (out[r.id!] ??= []).push(r.at);
  return out;
}

export async function getExerciseLog(userId: string, slug: string) {
  const rows = await db.select({
    id: workout.id, startedAt: workout.startedAt, weight: workoutSet.weight, reps: workoutSet.reps,
  }).from(workoutSet).innerJoin(workout, eq(workout.id, workoutSet.workoutId))
    .where(and(eq(workout.userId, userId), eq(workoutSet.slug, slug), counts, isNotNull(workout.finishedAt)))
    .orderBy(asc(workout.startedAt), asc(workoutSet.exercisePosition), asc(workoutSet.position));
  const log = new Map<string, { id: string; date: Date; sets: { weight: number; reps: number }[] }>();
  for (const r of rows) {
    if (!log.has(r.id)) log.set(r.id, { id: r.id, date: r.startedAt, sets: [] });
    log.get(r.id)!.sets.push({ weight: r.weight, reps: r.reps });
  }
  return [...log.values()];
}

/** The browser's time zone (set by <TimeZone/>), else Vercel's guess from the IP address. */
export async function getTimeZone() {
  const cookie = (await cookies()).get("tz")?.value;
  for (const tz of [cookie && decodeURIComponent(cookie), (await headers()).get("x-vercel-ip-timezone")]) {
    try { if (tz) return new Intl.DateTimeFormat("en", { timeZone: tz }).resolvedOptions().timeZone; } catch {}
  }
  return "UTC";
}

export const formatDate = (d: Date, timeZone: string, year = false) =>
  d.toLocaleDateString("en", { timeZone, weekday: "short", day: "numeric", month: "short", ...(year && { year: "numeric" }) });

/** Calendar day in a time zone, as YYYY-MM-DD. */
export const dayKey = (d: Date, timeZone: string) => d.toLocaleDateString("sv-SE", { timeZone });
