import { groupsOf } from "./groups";
import type { Item } from "./programs";
import "server-only";
import licensed from "../../movekit/catalog.json";
import data from "@/data/exercises.json";
import steps from "@/data/exercise-steps.json";
import { allAngles as angleNames, allHands as handNames, angleOf, createSearch, handsOf, movementOf } from "./exercise-search";
import { muscleSets } from "./stats";

export type ExerciseSummary = { slug: string; name: string; muscles: string[]; equipment: string[]; poster?: string };
export type Exercise = ExerciseSummary & {
  aliases: string[]; secondary: string[]; difficulty: string; unilateral: boolean;
  video?: string; instructions: string[]; mistakes: string[]; hands: string[]; angle: string[]; kind?: string; movement?: string;
};

// Clips exist only for exercises in movekit/catalog.json. Re-running the importer adds more.
const clips = new Map(licensed.exercises.map((e) => [e.slug, e]));
const publicPath = (p: string) => p.replace("../public", "");

type Raw = { slug: string; name: string; aliases: string[]; primaryMuscles: string[]; secondaryMuscles: string[]; equipment: string[]; difficulty: string; isUnilateral: boolean; kind?: string };
export const exercises: Exercise[] = (data as Raw[]).map((e) => {
  const clip = clips.get(e.slug);
  return {
    slug: e.slug, name: e.name, aliases: e.aliases ?? [], muscles: e.primaryMuscles,
    secondary: e.secondaryMuscles ?? [], equipment: e.equipment, difficulty: e.difficulty,
    unilateral: !!e.isUnilateral,
    poster: clip && publicPath(clip.files.poster.path), video: clip && publicPath(clip.files.video.path),
    instructions: clip?.instructions ?? (steps as Record<string, string[]>)[e.slug] ?? [], mistakes: clip?.commonMistakes ?? [],
    hands: handsOf(e.name), angle: angleOf(e.name), kind: e.kind, movement: movementOf(e.name),
  };
}).sort((a, b) => a.name.localeCompare(b.name));

const bySlug = new Map(exercises.map((e) => [e.slug, e]));
export const getExercise = (slug: string) => bySlug.get(slug);
export const summarize = ({ slug, name, muscles, equipment, poster }: Exercise): ExerciseSummary =>
  ({ slug, name, muscles, equipment, poster });
/** Never fails, so old logs still render if an exercise is ever removed from the data. */
/** Names in a line, with the ones done back to back joined by a plus. */
export const exerciseNames = (items: { slug: string; linked?: boolean }[]) => groupsOf(items).map((g) => g.map((e) => summaryOf(e.slug).name).join(" + ")).join(", ");

export const summaryOf = (slug: string): ExerciseSummary => {
  const e = getExercise(slug);
  return e ? summarize(e) : { slug, name: slug.replaceAll("-", " "), muscles: [], equipment: [] };
};

/** Sets per muscle in a list of exercises. */
export const setsByMuscle = (items: Pick<Item, "slug" | "sets" | "setList">[]) => muscleSets(items.map(({ slug, sets: all, setList }) => {
  const sets = setList ? setList.filter((s) => s.kind !== "warmup").length : all;
  const e = getExercise(slug);
  return { muscles: e?.muscles ?? [], secondary: e?.secondary ?? [], sets };
}));
/** The muscles these exercises are for, most sets first. Muscles that only assist are left out. */
export const mainMuscles = (items: Pick<Item, "slug" | "sets" | "setList">[]) => {
  const main = new Set(items.flatMap((i) => getExercise(i.slug)?.muscles ?? []));
  return Object.entries(setsByMuscle(items)).filter(([m]) => main.has(m)).sort((a, b) => b[1] - a[1]).map(([m]) => m);
};

const values = (pick: (e: Exercise) => string[]) => [...new Set(exercises.flatMap(pick))].sort();
export const allMuscles = values((e) => e.muscles);
export const allEquipment = values((e) => e.equipment);

const find = createSearch(exercises);
export type Filters = { q?: string; muscle?: string; equipment?: string; hands?: string; angle?: string; demo?: boolean };

export const allHands = handNames.filter((h) => exercises.some((e) => e.hands.includes(h)));
export const allAngles = angleNames.filter((a) => exercises.some((e) => e.angle.includes(a)));

/** `close` means nothing matched every word, so these match most of them. */
export const findExercises = (f: Filters) => find(f.q ?? "", (e) =>
  (!f.muscle || e.muscles.includes(f.muscle)) && (!f.equipment || e.equipment.includes(f.equipment)) &&
  (!f.hands || e.hands.includes(f.hands)) && (!f.angle || e.angle.includes(f.angle)) && (!f.demo || !!e.video));
export const searchExercises = (f: Filters) => findExercises(f).found;

/** The same movement with other grips, angles and tools. Same tool first, then the closest in name. */
export function variationsOf(e: Exercise) {
  if (!e.movement) return [];
  const own = new Set(e.name.toLowerCase().split(/[^a-z0-9]+/)), tool = e.equipment.find((x) => x !== "Bench");
  const near = (x: Exercise) => (x.equipment.includes(tool ?? "") ? 4 : 0) + (x.hands.length + x.angle.length ? 2 : 0) - x.name.toLowerCase().split(/[^a-z0-9]+/).filter((w) => !own.has(w)).length;
  return exercises.filter((x) => x !== e && x.movement === e.movement && x.muscles.some((m) => e.muscles.includes(m))).map((x) => [near(x), x] as const)
    .sort((a, b) => b[0] - a[0]).map(([, x]) => x);
}
