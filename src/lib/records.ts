import "server-only";
import { sql } from "drizzle-orm";
import { db } from "./db";

/** Exercises per workout that beat everything the same person did before it. Matches isRecord in stats.ts. */
export async function countRecords(ids: string[]): Promise<Record<string, number>> {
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
