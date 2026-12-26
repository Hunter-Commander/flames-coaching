import { groupsOf } from "./groups";
import type { Item } from "./programs";
import "server-only";
import licensed from "../../movekit/catalog.json";
import data from "@/data/exercises.json";
import { muscleSets } from "./stats";

export type ExerciseSummary = { slug: string; name: string; muscles: string[]; equipment: string[]; poster?: string };
export type Exercise = ExerciseSummary & {
  aliases: string[]; secondary: string[]; difficulty: string; unilateral: boolean;
  video?: string; instructions: string[]; mistakes: string[];
};

// Clips exist only for exercises in movekit/catalog.json. Re-running the importer adds more.
const clips = new Map(licensed.exercises.map((e) => [e.slug, e]));
const publicPath = (p: string) => p.replace("../public", "");

export const exercises: Exercise[] = data.map((e) => {
  const clip = clips.get(e.slug);
  return {
    slug: e.slug, name: e.name, aliases: e.aliases ?? [], muscles: e.primaryMuscles,
    secondary: e.secondaryMuscles ?? [], equipment: e.equipment, difficulty: e.difficulty,
    unilateral: !!e.isUnilateral,
    poster: clip && publicPath(clip.files.poster.path), video: clip && publicPath(clip.files.video.path),
    instructions: clip?.instructions ?? [], mistakes: clip?.commonMistakes ?? [],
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

const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ");
const haystacks = new Map(exercises.map((e) => [
  e.slug, normalize([e.name, ...e.aliases, ...e.muscles, ...e.equipment].join(" ")),
]));

export function searchExercises(f: { q?: string; muscle?: string; equipment?: string; demo?: boolean }) {
  const words = normalize(f.q ?? "").split(" ").filter(Boolean);
  const phrase = words.join(" ");
  const rank = (e: Exercise) => {
    const name = normalize(e.name);
    return name === phrase ? 0 : name.startsWith(phrase) ? 1 : words.every((w) => name.includes(w)) ? 2 : 3;
  };
  const found = exercises.filter((e) =>
    (!f.muscle || e.muscles.includes(f.muscle)) &&
    (!f.equipment || e.equipment.includes(f.equipment)) &&
    (!f.demo || e.video) &&
    words.every((w) => haystacks.get(e.slug)!.includes(w)));
  return words.length ? found.sort((a, b) => rank(a) - rank(b) || a.name.length - b.name.length) : found;
}
