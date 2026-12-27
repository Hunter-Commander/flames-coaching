import "server-only";
import { and, count, desc, eq, sql } from "drizzle-orm";
import type { CheckIn } from "./check-in";
import { db } from "./db";
import { dayKey } from "./queries";
import type { Trained } from "./rewards";
import { checkIn, checkInPhoto } from "./schema";

export const checkInColumns = {
  id: checkIn.id, week: checkIn.week, day: checkIn.day, kg: checkIn.kg, energy: checkIn.energy, sleep: checkIn.sleep, hunger: checkIn.hunger, note: checkIn.note,
  sentTo: checkIn.sentTo, advice: checkIn.advice, decision: checkIn.decision, reply: checkIn.reply, answeredAt: checkIn.answeredAt,
  // The address changes with the picture, so a new one always shows.
  photo: sql<string | null>`case when ${checkInPhoto.checkInId} is not null then '/api/check-in/' || ${checkIn.id} || '?v=' || octet_length(${checkInPhoto.jpeg}) end`,
};
/** Someone's own check-ins, newest first. */
export const getCheckIns = (userId: string, limit = 52): Promise<CheckIn[]> => db.select(checkInColumns).from(checkIn)
  .leftJoin(checkInPhoto, eq(checkInPhoto.checkInId, checkIn.id)).where(eq(checkIn.userId, userId)).orderBy(desc(checkIn.week)).limit(limit);

export async function hasCheckedIn(userId: string, week: string) {
  const [row] = await db.select({ id: checkIn.id }).from(checkIn).where(and(eq(checkIn.userId, userId), eq(checkIn.week, week)));
  return !!row;
}
export async function countCheckIns(userId: string) {
  const [{ n }] = await db.select({ n: count() }).from(checkIn).where(eq(checkIn.userId, userId));
  return n;
}

/** Every finished workout, oldest first, with how many exercises beat all earlier ones. Matches isRecord in stats.ts. */
export async function getTrained(userId: string, timeZone: string): Promise<Trained[]> {
  const est = sql`case when s.reps <= 1 then s.weight * s.reps else s.weight * (1 + s.reps / 30.0) end`;
  const rows = await db.execute<{ id: string; at: string; volume: number; records: number }>(sql`
    with best as (
      select w.id, w.started_at, s.slug, max(${est}) as est, max(s.weight) as weight, max(s.reps) as reps, sum(s.weight * s.reps) as volume, bool_or(s.reps > 0) as counted
      from workout w join workout_set s on s.workout_id = w.id
      where w.user_id = ${userId} and w.finished_at is not null and s.kind <> 'warmup'
      group by w.id, s.slug
    ), beside as (
      select *, max(est) over before as prev_est, max(reps) over before as prev_reps from best
      window before as (partition by slug order by started_at, id rows between unbounded preceding and 1 preceding)
    )
    select w.id, extract(epoch from w.started_at)::float8 * 1000 as at, coalesce(sum(b.volume), 0)::float8 as volume,
      count(*) filter (where b.counted and b.prev_reps is not null and case when b.prev_est > 0 then b.est > b.prev_est + 0.01 else b.weight > 0 or b.reps > b.prev_reps end)::int as records
    from workout w left join beside b on b.id = w.id
    where w.user_id = ${userId} and w.finished_at is not null
    group by w.id order by w.started_at, w.id`);
  return [...rows].map((r) => ({ id: r.id, day: dayKey(new Date(Number(r.at)), timeZone), volume: Number(r.volume), records: Number(r.records) }));
}
