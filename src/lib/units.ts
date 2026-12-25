export type Unit = "kg" | "lb";
/** Units picked for single exercises, by slug. All others use the unit in settings. */
export type Units = Record<string, Unit>;
const KG_PER_LB = 0.45359237;

const round = (n: number, places: number) => Math.round(n * 10 ** places) / 10 ** places;

export const fromKg = (kg: number, unit: Unit) => (unit === "kg" ? round(kg, 2) : round(kg / KG_PER_LB, 1));
export const toKg = (value: number, unit: Unit) => (unit === "kg" ? value : value * KG_PER_LB);

export const formatWeight = (kg: number, unit: Unit) => `${fromKg(kg, unit).toLocaleString("en")} ${unit}`;
export const formatVolume = (kg: number, unit: Unit) =>
  `${Math.round(fromKg(kg, unit)).toLocaleString("en")} ${unit}`;

/** Epley estimate of a one-rep max. A single rep is its own max. */
export const estimateMax = (weight: number, reps: number) =>
  reps <= 1 ? weight * Math.max(reps, 0) : weight * (1 + reps / 30);

export const BAR = { kg: 20, lb: 45 };
const PLATES = { kg: [25, 20, 15, 10, 5, 2.5, 1.25], lb: [45, 35, 25, 10, 5, 2.5] };

/** Plates to put on each side of the bar, heaviest first. `short` is what can't be made up, in total. */
export function platesPerSide(total: number, unit: Unit) {
  let side = (total - BAR[unit]) / 2;
  const plates: number[] = [];
  for (const p of PLATES[unit]) while (side >= p - 1e-6) { plates.push(p); side -= p; }
  return { plates, short: round(Math.max(side, 0) * 2, 2) };
}

export function formatDuration(from: Date, to: Date) {
  const min = Math.max(1, Math.round((to.getTime() - from.getTime()) / 60000));
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
}
