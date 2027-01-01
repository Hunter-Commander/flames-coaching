import { and, asc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { alertText, isTodo } from "@/lib/alerts";
import { getAlerts } from "@/lib/alert-queries";
import { db } from "@/lib/db";
import { syncNotion } from "@/lib/notion";
import { pushToCoach } from "@/lib/push";
import { dayKey } from "@/lib/queries";
import { notionLink, pushDevice, socialProfile } from "@/lib/schema";

export const dynamic = "force-dynamic";
export const maxDuration = 300;
const DAY = 864e5;

/**
 * Vercel calls this four times a day (vercel.json). Each coach is served by the one call that falls in their morning, and
 * hears about each quiet client, ending plan or waiting check-in once. Calling it more often changes nothing.
 * Seven hours wide, because on the free plan a call can come up to an hour late.
 */
export async function GET(request: Request) {
  const start = Date.now();
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Not allowed", { status: 401 });
  const devices = await db.select({ userId: pushDevice.userId, timeZone: pushDevice.timeZone }).from(pushDevice).orderBy(pushDevice.updatedAt);
  const zones = new Map(devices.map((d) => [d.userId, d.timeZone]));
  const morning = [...zones].filter(([, timeZone]) => { const h = Number(new Intl.DateTimeFormat("en", { timeZone, hour: "numeric", hourCycle: "h23" }).format()); return h >= 7 && h < 14; });
  const coaches = morning.length ? await db.select().from(socialProfile).where(and(inArray(socialProfile.userId, morning.map(([id]) => id)), socialProfile.coaching)) : [];
  for (const coach of coaches) {
    const now = new Date(), last = coach.remindedAt;
    if (last && +now - +last < 20 * 36e5) continue;
    // Whoever writes the time first sends it.
    const [mine] = await db.update(socialProfile).set({ remindedAt: now }).where(and(eq(socialProfile.userId, coach.userId), last ? eq(socialProfile.remindedAt, last) : isNull(socialProfile.remindedAt))).returning({ id: socialProfile.userId });
    if (!mine) continue;
    try {
      const timeZone = zones.get(coach.userId)!, today = dayKey(now, timeZone), from = +(last ?? new Date(+now - DAY));
      // A check-in was announced when it came in, so it's only worth a reminder a day later.
      const due = (await getAlerts(coach.userId, timeZone)).filter(isTodo).filter((a) => { const at = +a.at + (a.kind === "checkin" ? DAY : 0); return at > from && at <= +now; });
      if (!due.length) continue;
      const lines = due.map((a) => (a.kind === "checkin" ? `${a.person.name}'s check-in is waiting` : alertText(a, today).title));
      await pushToCoach(coach.userId, "daily", { title: due.length === 1 ? lines[0] : `${due.length} things to look at today`, ...(due.length > 1 && { body: lines.join(". ") }), path: due.length === 1 ? `/clients/${due[0].person.id}` : "/notifications", tag: "daily" });
    } catch (e) { console.error("Reminder not sent", (e as Error).message); }
  }
  // Writes the week's summary in Notion on Mondays, and makes up for copies that failed or never ran. Coaches who waited longest go first.
  const linked = await db.select({ id: notionLink.userId }).from(notionLink).where(isNotNull(notionLink.rootId)).orderBy(asc(sql`coalesce(${notionLink.syncedAt}, 'epoch')`));
  for (const { id } of linked) {
    const time = 270000 - (Date.now() - start);
    if (time < 3000) break;
    await syncNotion(id, Math.min(time, 90000)).catch((e: Error) => console.error("Notion not up to date", e.message));
  }
  return Response.json({ ok: true });
}
