// Same as src/lib/alert-queries.ts, reading the sample data.
import type { Alert } from "@/lib/alerts";
import { scheduleOf, lastDay } from "@/lib/schedule";
import { addDays } from "@/lib/stats";
import { dayKey } from "./queries";
import { state } from "./store";
export async function getAlerts(_: string, tz: string): Promise<Alert[]> {
  const s = state.social, today = dayKey(new Date(), tz), seen = s.alertsSeenAt ?? new Date(0), out: (Omit<Alert, "id" | "unread"> & { target: string })[] = [];
  for (const c of s.clients) {
    const person = { id: c.id, name: c.name, image: null }, base = { person, ref: null, title: null, text: null, target: `c:${c.id}` };
    for (const w of c.workouts) if (w.finishedAt) {
      out.push({ ...base, kind: "workout", ref: w.id, title: w.name, at: w.finishedAt, target: `w:${w.id}` });
      for (const m of s.comments) if (m.workoutId === w.id && m.userId === c.id) out.push({ ...base, kind: "comment", ref: w.id, title: w.name, text: m.text, at: m.createdAt, target: `w:${w.id}` });
    }
    for (const x of c.checkIns ?? []) if (!x.answeredAt) out.push({ ...base, kind: "checkin", at: new Date(Date.now() - 6 * 36e5) });
    out.push({ ...base, kind: "joined", at: c.since });
    const quiet = new Date(Math.max(+c.since, ...c.workouts.map((w) => +(w.finishedAt ?? 0))) + 7 * 864e5);
    if (+quiet <= Date.now()) out.push({ ...base, kind: "quiet", at: quiet });
    const last = c.plans.map(scheduleOf).filter((x) => x !== null).map(lastDay).sort().at(-1);
    if (last && last >= addDays(today, -7) && last <= addDays(today, 3)) out.push({ ...base, kind: "ending", text: last, at: new Date(`${addDays(last, -3)}T00:00:00Z`) });
  }
  return out.filter((a) => a.kind === "quiet" || a.kind === "ending" || +a.at > Date.now() - 14 * 864e5).sort((a, b) => +b.at - +a.at)
    .map(({ target, ...a }) => ({ ...a, id: `${a.kind}:${a.ref ?? a.person.id}:${+a.at}`, unread: a.at > seen && !(s.alertReads ?? []).includes(target) }));
}
