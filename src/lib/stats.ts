import { setsOf } from "./plan-sets";
import type { Item } from "./programs";
import type { Unit } from "./units";
import { estimateMax, fromKg, toKg } from "./units";

export type SetLike = { weight: number; reps: number };

/** Sets per muscle. A muscle that only assists counts as half a set. */
export function muscleSets(rows: { muscles: string[]; secondary: string[]; sets: number }[]) {
  const out: Record<string, number> = {};
  for (const r of rows) {
    for (const m of r.muscles) out[m] = (out[m] ?? 0) + r.sets;
    for (const m of r.secondary) out[m] = (out[m] ?? 0) + r.sets / 2;
  }
  return out;
}

/** Scales sets per muscle to 0-1 for the body map. */
export function toLevels(sets: Record<string, number>) {
  const top = Math.max(1, ...Object.values(sets));
  return Object.fromEntries(Object.entries(sets).map(([m, n]) => [m, n / top]));
}

/** Monday of the week a YYYY-MM-DD day falls in. */
export function weekStart(day: string) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
export function addDays(day: string, n: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
/** Weeks in a row with a workout. The current week doesn't break the run while it's still going. */
export function weekStreak(days: string[], today: string) {
  const weeks = new Set(days.map(weekStart));
  let week = weekStart(today), n = 0;
  if (!weeks.has(week)) week = addDays(week, -7);
  while (weeks.has(week)) { n++; week = addDays(week, -7); }
  return n;
}

/** The next weight to try, in kg, once every set last time reached the planned reps. */
export function suggestWeight(last: SetLike[], targetReps: number | undefined, unit: Unit) {
  if (!targetReps || !last.length) return null;
  const top = Math.max(...last.map((s) => s.weight));
  if (!top || last.some((s) => s.reps < targetReps || s.weight < top)) return null;
  const step = unit === "kg" ? 2.5 : 5, next = fromKg(top, unit) + step;
  // Lifted in the other unit last time: suggest a weight these plates can make.
  const odd = unit === "kg" ? next % 0.25 !== 0 : next % 1 !== 0 && next % 2.5 !== 0;
  return toKg(odd ? Math.round(next / 2.5) * 2.5 : next, unit);
}

export type Best = { max: number; reps: number };
/** True when a set beats an earlier best. The first time you do an exercise is a baseline, not a record. */
export function isRecord(set: SetLike, best: Best | undefined) {
  if (!best || !set.reps) return false;
  return best.max > 0 ? estimateMax(set.weight, set.reps) > best.max + 0.01 : set.weight > 0 || set.reps > best.reps;
}

/** Rough length: each set takes about 40 seconds plus its rest. */
export const planMinutes = (items: Item[]) =>
  Math.max(5, Math.round(items.reduce((n, i) => n + setsOf(i).reduce((m, s) => m + s.restSeconds + 40, 0), 0) / 300) * 5);
