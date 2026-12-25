import "server-only";
import { and, asc, count, countDistinct, desc, eq, gte, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { db } from "./db";
import { plan, planExercise, workout, workoutSet } from "./schema";

const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export const getPlans = (userId: string) => db.query.plan.findMany({
  where: eq(plan.userId, userId), orderBy: desc(plan.updatedAt),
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
  }).from(workout).leftJoin(workoutSet, eq(workoutSet.workoutId, workout.id))
    .where(and(eq(workout.userId, userId), isNotNull(workout.finishedAt),
      opts.since ? gte(workout.startedAt, opts.since) : undefined))
    .groupBy(workout.id).orderBy(desc(workout.startedAt)).limit(opts.limit ?? 100).offset(opts.offset ?? 0);
}

export type LastSets = Record<string, { weight: number; reps: number }[]>;

/** What this person lifted the last time they did each exercise. */
export async function getLastSets(userId: string, slugs: string[]): Promise<LastSets> {
  if (!slugs.length) return {};
  const latest = db.selectDistinctOn([workoutSet.slug], { slug: workoutSet.slug, workoutId: workout.id })
    .from(workoutSet).innerJoin(workout, eq(workout.id, workoutSet.workoutId))
    .where(and(eq(workout.userId, userId), isNotNull(workout.finishedAt), inArray(workoutSet.slug, slugs)))
    .orderBy(workoutSet.slug, desc(workout.startedAt)).as("latest");
  const rows = await db.select({ slug: workoutSet.slug, weight: workoutSet.weight, reps: workoutSet.reps })
    .from(workoutSet)
    .innerJoin(latest, and(eq(latest.workoutId, workoutSet.workoutId), eq(latest.slug, workoutSet.slug)))
    .orderBy(asc(workoutSet.exercisePosition), asc(workoutSet.position));
  const out: LastSets = {};
  for (const { slug, ...set } of rows) (out[slug] ??= []).push(set);
  return out;
}

export async function getExerciseLog(userId: string, slug: string) {
  const rows = await db.select({
    id: workout.id, startedAt: workout.startedAt, weight: workoutSet.weight, reps: workoutSet.reps,
  }).from(workoutSet).innerJoin(workout, eq(workout.id, workoutSet.workoutId))
    .where(and(eq(workout.userId, userId), eq(workoutSet.slug, slug), isNotNull(workout.finishedAt)))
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
