import { addDays, weekStart, weekStreak } from "./stats";
import type { IconName } from "@/components/icon";

/** Points are for showing up and getting stronger. Never for weight lost or for eating less. */
export const POINTS = { day: 10, record: 5, checkIn: 20 };
/** Personal bests in one workout that earn points. */
export const RECORDS = 3;

export type Trained = { id: string; day: string; volume: number; records: number };
type Group = { id: string; name: string; icon: IconName; one: string; many: string; steps: number[] };
const groups: Group[] = [
  { id: "workouts", name: "Workouts", icon: "exercises", one: "workout", many: "workouts", steps: [1, 5, 10, 25, 50, 100, 200, 365, 500, 1000] },
  { id: "weeks", name: "Weeks in a row", icon: "program", one: "week", many: "weeks in a row", steps: [2, 4, 8, 12, 26, 52, 104] },
  { id: "records", name: "Personal bests", icon: "trophy", one: "personal best", many: "personal bests", steps: [1, 5, 10, 25, 50, 100, 250] },
  { id: "checkins", name: "Check-ins", icon: "coach", one: "check-in", many: "check-ins", steps: [1, 4, 12, 26, 52] },
  { id: "lifted", name: "Weight lifted", icon: "chart", one: "tonne lifted", many: "tonnes lifted", steps: [1, 10, 25, 50, 100, 250, 500, 1000] },
];
export type Badge = Omit<Group, "steps"> & { count: number; reached: number | null; next: number | null };
export const badgeText = (b: Pick<Badge, "one" | "many">, n: number) => `${n.toLocaleString("en")} ${n === 1 ? b.one : b.many}`;

/** Level 2 takes 100 points, and each level after that 100 more than the one before. */
export const pointsFor = (level: number) => 50 * level * (level - 1);
export function levelOf(points: number) {
  let level = 1;
  while (points >= pointsFor(level + 1)) level++;
  const from = pointsFor(level), to = pointsFor(level + 1);
  return { level, part: (points - from) / (to - from), left: to - points };
}

/** The longest run of weeks with a workout, so a badge stays once it's earned. */
export function longestStreak(days: string[]) {
  const weeks = [...new Set(days.map(weekStart))].sort();
  let best = 0, run = 0;
  weeks.forEach((w, i) => { run = i && weeks[i - 1] === addDays(w, -7) ? run + 1 : 1; best = Math.max(best, run); });
  return best;
}

/** Worked out from the log every time, so it's always right after an edit and nothing can get out of step. */
export function rewardsOf(list: Trained[], checkIns: number, today: string) {
  const days = list.map((w) => w.day), records = list.reduce((n, w) => n + w.records, 0);
  const points = new Set(days).size * POINTS.day + list.reduce((n, w) => n + Math.min(RECORDS, w.records), 0) * POINTS.record + checkIns * POINTS.checkIn;
  const counts: Record<string, number> = { workouts: list.length, weeks: longestStreak(days), records, checkins: checkIns, lifted: Math.floor(list.reduce((n, w) => n + w.volume, 0) / 1000) };
  const badges = groups.map(({ steps, ...g }): Badge => ({ ...g, count: counts[g.id], reached: steps.filter((s) => s <= counts[g.id]).at(-1) ?? null, next: steps.find((s) => s > counts[g.id]) ?? null }));
  return { points, ...levelOf(points), streak: weekStreak(days, today), thisWeek: days.some((d) => weekStart(d) === weekStart(today)), badges };
}
export type Rewards = ReturnType<typeof rewardsOf>;

/** What one workout added, compared with the log just before it. `list` is oldest first. */
export function earnedBy(list: Trained[], id: string) {
  const i = list.findIndex((w) => w.id === id);
  if (i < 0) return null;
  const day = list[i].day, before = rewardsOf(list.slice(0, i), 0, day), after = rewardsOf(list.slice(0, i + 1), 0, day);
  return { points: after.points - before.points, badges: after.badges.filter((b, n) => b.reached !== before.badges[n].reached) };
}
