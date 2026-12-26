import { MEALS, type Meal } from "./food";

/** The meals someone swapped to, for one day. Kept in a cookie so the plan opens the way they left it. */
export type Picks = Partial<Record<Meal, string>>;
export const writePicks = (day: string, p: Picks) => [day, ...MEALS.map((m) => p[m] ?? "")].join("~");
export function readPicks(cookie: string | undefined, day: string): Picks {
  const [at, ...ids] = (cookie ?? "").split("~");
  return at === day ? Object.fromEntries(MEALS.map((m, i) => [m, ids[i] || undefined])) : {};
}
