import { addDays } from "./stats";

/** Weekdays are 1 (Monday) to 7. Weeks count from the start day, so each week holds every chosen weekday once. */
export type Schedule = { days: number[]; weeks: number; startsOn: string };
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const MAX_WEEKS = 52;

export const scheduleOf = (p: { days?: number[] | null; weeks?: number | null; startsOn?: string | null }): Schedule | null =>
  p.days?.length && p.weeks && p.startsOn ? { days: p.days, weeks: p.weeks, startsOn: p.startsOn } : null;

export const weekdayOf = (day: string) => ((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7) + 1;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export const lastDay = (s: Schedule) => addDays(s.startsOn, s.weeks * 7 - 1);
export const isPlanned = (s: Schedule, day: string) => day >= s.startsOn && day <= lastDay(s) && s.days.includes(weekdayOf(day));
export const dayNames = (days: number[]) => (days.length === 7 ? "Every day" : [...days].sort().map((d) => WEEKDAYS[d - 1]).join(", "));
export const shortDay = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en", { day: "numeric", month: "short", timeZone: "UTC" });
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * How it's going. `trained` is every day this routine was done. A session counts for its week even on another day,
 * and extra sessions don't make up for other weeks. Only finished weeks can have missed sessions.
 */
export function progress(s: Schedule, trained: string[], today: string) {
  const at = Math.floor(daysBetween(s.startsOn, today) / 7), planned = s.days.length;
  const perWeek = Array.from({ length: s.weeks }, () => 0);
  for (const day of new Set(trained)) {
    const i = Math.floor(daysBetween(s.startsOn, day) / 7);
    if (i >= 0 && i < s.weeks) perWeek[i] = Math.min(planned, perWeek[i] + 1);
  }
  const state = at < 0 ? "soon" as const : at >= s.weeks ? "over" as const : "on" as const;
  const thisWeek = state === "on" ? perWeek[at] : 0;
  const start = addDays(s.startsOn, at * 7);
  const soFar = state === "on" ? Array.from({ length: daysBetween(start, today) + 1 }, (_, i) => addDays(start, i)).filter((d) => isPlanned(s, d)).length : 0;
  return {
    state, week: at + 1, planned, total: planned * s.weeks, done: perWeek.reduce((a, b) => a + b, 0), thisWeek,
    missed: perWeek.slice(0, Math.max(0, at)).reduce((n, done) => n + planned - done, 0),
    /** Planned for today and still to do. */
    due: isPlanned(s, today) && !trained.includes(today) && thisWeek < soFar,
  };
}

/**
 * Whether a planned day is done. A session on its own day counts first; one on another day fills the
 * earliest planned day left in the same week. Missed only once that week is over.
 */
export function dayState(s: Schedule, trained: string[], day: string, today: string): "done" | "missed" | null {
  const start = addDays(s.startsOn, Math.floor(daysBetween(s.startsOn, day) / 7) * 7);
  const week = Array.from({ length: 7 }, (_, i) => addDays(start, i)), planned = week.filter((d) => isPlanned(s, d));
  const done = new Set(planned.filter((d) => trained.includes(d)));
  let extra = week.filter((d) => trained.includes(d) && !done.has(d)).length;
  for (const d of planned) if (extra && !done.has(d)) { done.add(d); extra--; }
  return done.has(day) ? "done" : today > week[6] ? "missed" : null;
}
