// Same functions as src/lib/queries.ts, reading the sample data.
import { state } from "./store";
const done = () => state.workouts.filter((w) => w.finishedAt).sort((a, b) => +b.startedAt - +a.startedAt);
export const getPlans = async (_: string) => [...state.plans];
export const getPlan = async (_: string, id: string) => state.plans.find((p) => p.id === id);
export const getWorkout = async (_: string, id: string) => state.workouts.find((w) => w.id === id);
export const getActiveWorkout = async (_: string) => state.workouts.find((w) => !w.finishedAt);
export async function getHistory(_: string, o: { since?: Date; limit?: number; offset?: number } = {}) {
  return done().filter((w) => !o.since || w.startedAt >= o.since).slice(o.offset ?? 0, (o.offset ?? 0) + (o.limit ?? 100)).map((w) => ({
    ...w, sets: w.sets.length, volume: w.sets.reduce((n, s) => n + s.weight * s.reps, 0),
  }));
}
export async function getLastSets(_: string, slugs: string[]) {
  const out: Record<string, { weight: number; reps: number }[]> = {};
  for (const slug of slugs) {
    const w = done().find((x) => x.sets.some((s) => s.slug === slug));
    if (w) out[slug] = w.sets.filter((s) => s.slug === slug).map(({ weight, reps }) => ({ weight, reps }));
  }
  return out;
}
export const getExerciseLog = async (_: string, slug: string) => done().reverse()
  .map((w) => ({ id: w.id, date: w.startedAt, sets: w.sets.filter((s) => s.slug === slug) })).filter((w) => w.sets.length);
export const getTimeZone = async () => Intl.DateTimeFormat().resolvedOptions().timeZone;
export const formatDate = (d: Date, timeZone: string, year = false) =>
  d.toLocaleDateString("en", { timeZone, weekday: "short", day: "numeric", month: "short", ...(year && { year: "numeric" }) });
export const dayKey = (d: Date, timeZone: string) => d.toLocaleDateString("sv-SE", { timeZone });
