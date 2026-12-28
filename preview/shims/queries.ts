// Same functions as src/lib/queries.ts, reading the sample data.
import { estimateMax } from "@/lib/units";
import { state, type WSet } from "./store";
const counted = (w: { sets: WSet[] }) => w.sets.filter((s) => s.kind !== "warmup");
const done = () => state.workouts.filter((w) => w.finishedAt).sort((a, b) => +b.startedAt - +a.startedAt);
export const getPlans = async (_: string) => state.plans.filter((p) => !p.forClientId);
export const getPlan = async (_: string, id: string) => state.plans.find((p) => p.id === id);
export const getWorkout = async (_: string, id: string) => state.workouts.filter((w) => w.id === id).map((w) => ({ ...w, hidden: !!w.hidden }))[0];
export const getActiveWorkout = async (_: string) => state.workouts.find((w) => !w.finishedAt);
export async function getHistory(_: string, o: { since?: Date; limit?: number; offset?: number } = {}) {
  return done().filter((w) => !o.since || w.startedAt >= o.since).slice(o.offset ?? 0, (o.offset ?? 0) + (o.limit ?? 100)).map((w) => ({
    ...w, finishedAt: w.finishedAt!, sets: counted(w).length, volume: counted(w).reduce((n, s) => n + s.weight * s.reps, 0),
  }));
}
export async function getLastSets(_: string, slugs: string[]) {
  const out: Record<string, { weight: number; reps: number }[]> = {};
  for (const slug of slugs) {
    const w = done().find((x) => counted(x).some((s) => s.slug === slug));
    if (w) out[slug] = counted(w).filter((s) => s.slug === slug).map(({ weight, reps }) => ({ weight, reps }));
  }
  return out;
}
export async function getBests(who: string, slugs: string[], before?: Date) {
  const out: Record<string, { max: number; reps: number }> = {};
  const theirs = state.social.clients.find((f) => f.id === who)?.workouts;
  for (const w of theirs ?? done()) if (!before || w.startedAt < before) for (const s of counted(w)) if (slugs.includes(s.slug)) {
    const b = (out[s.slug] ??= { max: 0, reps: 0 });
    b.max = Math.max(b.max, estimateMax(s.weight, s.reps)); b.reps = Math.max(b.reps, s.reps);
  }
  return out;
}
export async function getSetCounts(_: string, since: Date) {
  const n = new Map<string, number>();
  for (const w of done()) if (w.startedAt >= since) for (const s of counted(w)) n.set(s.slug, (n.get(s.slug) ?? 0) + 1);
  return [...n].map(([slug, sets]) => ({ slug, sets }));
}
export async function getPlanDates(_: string) {
  const out: Record<string, Date> = {};
  for (const w of done().reverse()) if (w.planId) out[w.planId] = w.startedAt;
  return out;
}
export const getExerciseLog = async (_: string, slug: string) => done().reverse()
  .map((w) => ({ id: w.id, date: w.startedAt, sets: counted(w).filter((s) => s.slug === slug) })).filter((w) => w.sets.length);
export const getTimeZone = async () => Intl.DateTimeFormat().resolvedOptions().timeZone;
export const formatDate = (d: Date, timeZone: string, year = false) =>
  d.toLocaleDateString("en", { timeZone, weekday: "short", day: "numeric", month: "short", ...(year && { year: "numeric" }) });
export const dayKey = (d: Date, timeZone: string) => d.toLocaleDateString("sv-SE", { timeZone });
export async function getActiveRun(_: string) {
  if (!state.run) return null;
  return { ...state.run, trained: done().filter((w) => w.runId === state.run!.id).map((w) => ({
    week: w.programWeek ?? null, day: w.programDay ?? null, sets: counted(w).length, volume: counted(w).reduce((n, s) => n + s.weight * s.reps, 0),
  })) };
}
export const getBodyWeights = async (who: string) => state.social.clients.find((c) => c.id === who)?.weights ?? state.weights;
export const getUnits = async (_: string) => state.units ?? {};
export const getNotes = async (_: string, _slugs: string[]) => state.notes;
export async function getWorkoutLines(ids: string[]) {
  return Object.fromEntries([...state.workouts, ...state.social.clients.flatMap((f) => f.workouts)].filter((w) => ids.includes(w.id)).map((w) => {
    const lines: { slug: string; sets: number; at: number }[] = [];
    for (const s of counted(w)) {
      const line = lines.find((l) => l.at === s.exercisePosition);
      if (line) line.sets++; else lines.push({ slug: s.slug, sets: 1, at: s.exercisePosition });
    }
    return [w.id, lines];
  }));
}
export const getPlanTimes = async (_: string, ids: string[]) => Object.fromEntries(ids.map((id) => [id, done().filter((w) => w.planId === id).map((w) => w.startedAt)]));
export const getLogTotals = async (_: string) => ({ n: done().length, last: done().map((w) => w.startedAt).sort((a, b) => +b - +a)[0] ?? null });
