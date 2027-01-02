import "server-only";
import { sql } from "drizzle-orm";
import { cache } from "react";
import type { Alert, AlertKind } from "./alerts";
import { db } from "./db";
import { dayKey } from "./queries";

/**
 * What happened with this coach's clients in the last two weeks, newest first. It's worked out from the records themselves, so
 * a hidden or deleted workout, an answered check-in or a client who left takes its notification along.
 */
export const getAlerts = cache(async (me: string, timeZone: string): Promise<Alert[]> => {
  const today = dayKey(new Date(), timeZone);
  const rows = await db.execute<{ kind: AlertKind; ref: string | null; id: string; name: string; image: string | null; title: string | null; text: string | null; at: number; unread: boolean }>(sql`
    with mine as (select client_id, created_at from coaching where coach_id = ${me}),
    seen as (select w.id, w.user_id, w.name, w.finished_at from workout w join mine on mine.client_id = w.user_id where w.finished_at is not null and not w.hidden),
    events as (
      (select 'workout' as kind, s.id::text as ref, s.user_id as client, s.name as title, null as text, s.finished_at as at, 'w:' || s.id as target
        from seen s join mine on mine.client_id = s.user_id where s.finished_at >= mine.created_at and s.finished_at > now() - interval '14 days' order by s.finished_at desc limit 60)
      union all
      (select 'comment', s.id::text, s.user_id, s.name, c.text, c.created_at, 'w:' || s.id
        from workout_comment c join seen s on s.id = c.workout_id and s.user_id = c.user_id join mine on mine.client_id = s.user_id
        where c.created_at >= mine.created_at and c.created_at > now() - interval '14 days' order by c.created_at desc limit 60)
      union all
      select 'checkin', null, i.user_id, null, null, coalesce(i.sent_at, i.created_at), 'c:' || i.user_id
        from check_in i join mine on mine.client_id = i.user_id where i.sent_to = ${me} and i.answered_at is null and i.created_at > now() - interval '14 days'
      union all
      select 'joined', null, client_id, null, null, created_at, 'c:' || client_id from mine where created_at > now() - interval '14 days'
      union all
      select 'left', null, d.client_id, null, null, d.created_at, 'l:' || d.client_id from departure d
        where d.coach_id = ${me} and d.created_at > now() - interval '14 days' and not exists (select 1 from mine where mine.client_id = d.client_id)
      union all
      select 'quiet', null, q.client_id, null, null, q.last + interval '7 days', 'c:' || q.client_id
        from (select mine.client_id, greatest(mine.created_at, max(s.finished_at)) as last from mine left join seen s on s.user_id = mine.client_id group by mine.client_id, mine.created_at) q
        where q.last between now() - interval '28 days' and now() - interval '7 days'
      union all
      select 'ending', null, e.user_id, null, e.last::text, greatest(e.sent, ((e.last - 3)::timestamp at time zone ${timeZone})), 'c:' || e.user_id
        from (select p.user_id, max(p.starts_on + p.weeks * 7 - 1) as last, max(p.sent_at) as sent from plan p join mine on mine.client_id = p.user_id
          where p.coach_id = ${me} and p.weeks is not null and p.starts_on is not null group by p.user_id) e
        where e.last between ${today}::date - 7 and ${today}::date + 3
    )
    select e.kind, e.ref, u.id, u.name, u.image, e.title, e.text, extract(epoch from e.at)::float8 * 1000 as at,
      e.at > greatest((select alerts_seen_at from social_profile where user_id = ${me}), r.at) as unread
    from events e join "user" u on u.id = e.client left join alert_read r on r.user_id = ${me} and r.target = e.target
    order by e.at desc`);
  return [...rows].map((r) => ({ id: `${r.kind}:${r.ref ?? r.id}:${Math.round(Number(r.at))}`, kind: r.kind, person: { id: r.id, name: r.name, image: r.image }, at: new Date(Number(r.at)), unread: r.unread, ref: r.ref, title: r.title, text: r.text }));
});
