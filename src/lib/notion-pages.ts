import { summaryOf } from "./exercises";
import { groupName, groupsOf } from "./groups";
import { setsOf } from "./plan-sets";
import { dayNames, lastDay, plural, scheduleOf, shortDay } from "./schedule";
import type { PlanSet } from "./plan-sets";
import type { SetKind } from "./schema";
import { addDays } from "./stats";
import { formatDuration, formatVolume, formatWeight, type Unit } from "./units";

export type Block = { type: string; [key: string]: unknown };
type Row = { slug: string; sets: number; reps: number; restSeconds: number; setList?: PlanSet[] | null; linked?: boolean };
export type NotionWorkout = { name: string; exercises: Row[]; sentAt: Date | null; note: string | null; days?: number[] | null; weeks?: number | null; startsOn?: string | null };

type Look = { bold?: boolean; color?: string };
const text = (content: string, annotations?: Look) => ({ type: "text", text: { content: content.slice(0, 2000) }, ...(annotations && { annotations }) });
export const titleOf = (name: string) => ({ title: { title: [text(name)] } });
const line = (...parts: ReturnType<typeof text>[]): Block => ({ type: "paragraph", paragraph: { rich_text: parts } });
const limit = (words: string): Block[] => [line(text(words, { color: "gray" })), { type: "divider", divider: {} }];
const long = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const date = (at: Date, timeZone: string) => at.toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric", timeZone });

const rest = (s: number) => (!s ? "None" : s >= 60 ? `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ""}` : `${s} s`);
/** One value when they're all the same, otherwise one per set. */
const each = (all: string[]) => (all.every((x) => x === all[0]) ? all[0] : all.join(", "));

export type NotionWeek = { week: string; workouts: number; planned: number; done: number; records: number };
const span = (week: string) => `${shortDay(week)} to ${shortDay(addDays(week, 6))}`;
const table = (head: string[], rows: string[][]): Block => ({ type: "table", table: { table_width: head.length, has_column_header: true, has_row_header: false, children: [head, ...rows].map((cells) => ({ type: "table_row", table_row: { cells: cells.map((c) => (c ? [text(c)] : [])) } })) } });
const weekText = (w: NotionWeek) => [`${w.workouts ? plural(w.workouts, "workout") : "No workouts"}.`, w.planned && `${w.done} of ${w.planned} planned done${w.planned > w.done ? `, ${w.planned - w.done} missed` : ""}.`, w.records && `${plural(w.records, "personal best")}.`].filter(Boolean).join(" ");

/** `weeks` newest first. */
export const clientBlocks = (name: string, since: Date, timeZone: string, weeks: NotionWeek[]): Block[] => [
  line(text(`Client since ${date(since, timeZone)}.`, { bold: true })),
  ...(weeks.length ? [line(text(`${span(weeks[0].week)}: `, { bold: true }), text(weekText(weeks[0])))] : []),
  ...(weeks.length > 1 ? [table(["Week", "Workouts", "Planned done", "Personal bests"], weeks.map((w) => [span(w.week), `${w.workouts}`, w.planned ? `${w.done} of ${w.planned}` : "None planned", `${w.records}`]))] : []),
  ...limit(`Flames Coach updates what's above this line. Each workout you make for ${name} gets its own page below. Add your own notes anywhere under the line.`),
];

export function workoutBlocks(w: NotionWorkout, client: string, timeZone: string): Block[] {
  const schedule = scheduleOf(w), groups = groupsOf(w.exercises);
  const label = (g: number, i: number) => `${g + 1}${groups[g].length > 1 ? String.fromCharCode(97 + i) : ""}`;
  const rows = groups.flatMap((group, g) => group.map((e, i) => {
    const sets = setsOf(e), more = i < group.length - 1;
    return [label(g, i), summaryOf(e.slug).name, `${sets.length}`, each(sets.map((s) => `${s.reps}`)), more ? `Straight on to ${label(g, i + 1)}` : each(sets.map((s) => rest(s.restSeconds)))];
  }));
  return [
    line(text(schedule ? `${dayNames(schedule.days)} for ${plural(schedule.weeks, "week")}, ${long(schedule.startsOn)} to ${long(lastDay(schedule))}.` : "No set days.", { bold: true }),
      text(w.sentAt ? ` Sent to ${client} on ${date(w.sentAt, timeZone)}.` : ` Not sent to ${client} yet.`)),
    ...(w.note ? [{ type: "quote", quote: { rich_text: [text(w.note)] } }] : []),
    table(["", "Exercise", "Sets", "Reps", "Rest"], rows),
    ...groups.flatMap((group, g) => (group.length > 1 ? [line(text(`${label(g, 0)} to ${label(g, group.length - 1)}: ${groupName(group.length).toLowerCase()}. Done back to back, with the rest after each round.`))] : [])),
    ...limit("Flames Coach updates what's above this line. Write your own notes below it."),
  ];
}
export type NotionSession = { name: string; startedAt: Date; finishedAt: Date; records: number; sets: { slug: string; exercisePosition: number; weight: number; reps: number; kind: SetKind; linked: boolean }[] };
export const sessionTitle = (s: Pick<NotionSession, "name" | "finishedAt">, timeZone: string) => `${date(s.finishedAt, timeZone)}, ${s.name}`;
export function sessionBlocks(s: NotionSession, unit: Unit): Block[] {
  const work = s.sets.filter((x) => x.kind !== "warmup"), exercises = [...new Set(work.map((x) => x.exercisePosition))].map((p) => work.filter((x) => x.exercisePosition === p));
  const volume = work.reduce((n, x) => n + x.weight * x.reps, 0);
  const one = (x: (typeof work)[number]) => `${x.weight ? `${formatWeight(x.weight, unit)} × ${x.reps}` : plural(x.reps, "rep")}${x.kind === "drop" ? " (drop set)" : x.kind === "failure" ? " (to failure)" : ""}`;
  return [
    line(text(`${formatDuration(s.startedAt, s.finishedAt)}, ${plural(work.length, "set")}${volume ? `, ${formatVolume(volume, unit)} lifted` : ""}.`, { bold: true }), ...(s.records ? [text(` ${plural(s.records, "personal best")}.`)] : [])),
    ...(exercises.length ? [table(["Exercise", "Sets", "What they did"], exercises.slice(0, 99).map((e) => [`${summaryOf(e[0].slug).name}${e[0].linked ? " (superset with the one above)" : ""}`, `${e.length}`, e.map(one).join(", ")]))] : []),
    ...limit("From Flames Coaching. Write your own notes below this line."),
  ];
}
export const REMOVED = "Removed workout";
export const removedBlock = () => line(text("The client hid or deleted this workout."));

export const endedBlock = (words: string): Block => ({ type: "paragraph", paragraph: { rich_text: [text(words, { bold: true })], color: "gray_background" } });

/** The page id at the end of a Notion link, or on its own. */
export function pageIdFrom(link: string) {
  const path = link.trim().split(/[?#]/)[0], hex = path.replace(/-/g, "").match(/[0-9a-f]{32}$/i)?.[0].toLowerCase();
  return hex ? hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5") : null;
}
