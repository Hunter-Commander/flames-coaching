// Same functions as src/lib/check-in-queries.ts, reading the sample data.
import { isRecord } from "@/lib/stats";
import type { Trained } from "@/lib/rewards";
import { dayKey, getBests, getTimeZone } from "./queries";
import { state } from "./store";
const list = () => [...(state.checkIns ?? [])].sort((a, b) => (a.week < b.week ? 1 : -1));
export const getCheckIns = async (_: string, limit = 52) => list().slice(0, limit);
export const hasCheckedIn = async (_: string, week: string) => list().some((c) => c.week === week);
export const countCheckIns = async (_: string) => list().length;
export async function getTrained(_: string): Promise<Trained[]> {
  const tz = await getTimeZone(), done = state.workouts.filter((w) => w.finishedAt).sort((a, b) => +a.startedAt - +b.startedAt);
  return Promise.all(done.map(async (w) => {
    const sets = w.sets.filter((s) => s.kind !== "warmup"), bests = await getBests("me", sets.map((s) => s.slug), w.startedAt);
    return { id: w.id, day: dayKey(w.startedAt, tz), volume: sets.reduce((n, s) => n + s.weight * s.reps, 0), records: new Set(sets.filter((s) => isRecord(s, bests[s.slug])).map((s) => s.slug)).size };
  }));
}
