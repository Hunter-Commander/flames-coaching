import { z } from "zod";
import { restingKcal, whole, type Macros } from "./food";
import { ADULT, type Details } from "./intake";
import { shortDay } from "./schedule";
import { addDays } from "./stats";
import { fromKg, type Unit } from "./units";

export type Feeling = "low" | "ok" | "high";
export const questions: { id: "energy" | "sleep" | "hunger"; name: string; answers: Record<Feeling, string> }[] = [
  { id: "energy", name: "Energy", answers: { low: "Low", ok: "Okay", high: "High" } },
  { id: "sleep", name: "Sleep", answers: { low: "Poor", ok: "Okay", high: "Good" } },
  { id: "hunger", name: "Hunger", answers: { low: "Low", ok: "Okay", high: "High" } },
];

/** A picture is made small on the phone first, so this is far more than one needs. In base64 letters. */
export const PHOTO_LIMIT = 600_000;
const feeling = z.enum(["low", "ok", "high"]);
export const checkInInput = z.object({
  kg: z.number().min(30).max(300), energy: feeling, sleep: feeling, hunger: feeling, note: z.string().trim().max(500),
  /** Left out to keep the one there is, null to remove it. */
  photo: z.string().startsWith("data:image/jpeg;base64,").max(PHOTO_LIMIT).nullish(),
  send: z.boolean(),
});
export type CheckInInput = z.infer<typeof checkInInput>;

/** What to do about the calories. `rate` is kilograms a week. */
export type Advice =
  | { kind: "setup" }
  | { kind: "young" }
  | { kind: "wait"; ready: string | null }
  | { kind: "hold"; rate: number; at: Macros }
  | { kind: "low"; rate: number; at: Macros }
  | { kind: "eat"; rate: number; at: Macros; eaten: number }
  | { kind: "change"; rate: number; at: Macros; to: Macros };
export type CheckIn = {
  id: string; week: string; day: string; kg: number; energy: Feeling; sleep: Feeling; hunger: Feeling; note: string | null; sentTo: string | null;
  advice: Advice; decision: "took" | "kept" | null; reply: string | null; answeredAt: Date | null; photo: string | null;
};

/** Percent of body weight a week that suits each goal, and what to steer towards. */
const pace = { lose: [-1, -0.6, -0.25], keep: [-0.25, 0, 0.25], gain: [0.1, 0.25, 0.5] } as const;
const DAYS = 28, SPAN = 14, WEIGH_INS = 3, STEP = 250;

/** The slope of the straight line that fits the weigh-ins best, in kilograms a week. One odd day hardly moves it. */
export function weeklyRate(list: { day: string; weight: number }[]) {
  const x = list.map((w) => Date.parse(w.day) / 6048e5), mean = (a: number[]) => a.reduce((n, v) => n + v, 0) / a.length;
  const mx = mean(x), my = mean(list.map((w) => w.weight)), spread = x.reduce((n, v) => n + (v - mx) ** 2, 0);
  return spread ? list.reduce((n, w, i) => n + (x[i] - mx) * (w.weight - my), 0) / spread : 0;
}

/** Compares the weight trend since the targets were set with the goal. Changes are small, and never go below what the body uses at rest. */
export function advise({ details, target, setDay, weights, food, today }: {
  details: Details | null; target: Macros | null; setDay: string | null; weights: { day: string; weight: number }[]; food: { day: string; kcal: number }[]; today: string;
}): Advice {
  if (!details || !target) return { kind: "setup" };
  if (details.age < ADULT) return { kind: "young" };
  // Weigh-ins from before the targets changed say nothing about them. Two days' grace covers a coach who answers later.
  const oldest = addDays(today, -DAYS), from = setDay && addDays(setDay, -2) > oldest ? addDays(setDay, -2) : oldest;
  const list = weights.filter((w) => w.day >= from && w.day <= today).sort((a, b) => (a.day < b.day ? -1 : 1));
  const ready = addDays(list[0]?.day ?? today, SPAN);
  if (ready > today || list.length < WEIGH_INS) return { kind: "wait", ready: ready > today ? ready : null };

  const at = { kcal: target.kcal, protein: target.protein, carbs: target.carbs, fat: target.fat };
  const kg = list.at(-1)!.weight, rate = weeklyRate(list), percent = (rate / kg) * 100;
  const goal = details.goal === "lose" && kg / (details.cm / 100) ** 2 < 18.5 ? "keep" : details.goal;
  const [least, aim, most] = pace[goal];
  if (percent >= least && percent <= most) return { kind: "hold", rate, at };

  // New targets don't help while the old ones aren't being followed.
  const days = food.filter((d) => d.kcal > target.kcal / 2), eaten = days.reduce((n, d) => n + d.kcal, 0) / days.length;
  if (days.length >= 4 && (percent > most ? eaten > target.kcal * 1.1 : eaten < target.kcal * 0.9)) return { kind: "eat", rate, at, eaten };

  const floor = Math.ceil(Math.max(details.sex === "male" ? 1500 : 1200, restingKcal({ ...details, kg })) / 10) * 10;
  const wanted = (((aim / 100) * kg - rate) * 7700) / 7, size = Math.max(100, Math.min(STEP, Math.round(Math.abs(wanted) / 50) * 50));
  const kcal = wanted > 0 ? target.kcal + size : Math.max(floor, target.kcal - size), change = kcal - target.kcal;
  if (wanted < 0 && change > -50) return { kind: "low", rate, at };
  // Protein stays. Carbs and fat share the change as they share the calories now.
  const rest = target.carbs * 4 + target.fat * 9, share = rest > 0 ? Math.max(0, (rest + change) / rest) : 1;
  return { kind: "change", rate, at, to: { kcal: Math.round(kcal), protein: target.protein, carbs: Math.round(target.carbs * share), fat: Math.round(target.fat * share) } };
}

/** Whether the targets are still the ones the advice was about. */
export const stillFits = (a: Advice, now: Macros | null): a is Extract<Advice, { kind: "change" }> =>
  a.kind === "change" && !!now && (["kcal", "protein", "carbs", "fat"] as const).every((k) => Math.abs(a.at[k] - now[k]) < 0.5);

export const trendText = (rate: number, unit: Unit) => {
  const n = Math.round(Math.abs(fromKg(rate, unit)) * 10) / 10;
  return n ? `${rate < 0 ? "losing" : "gaining"} about ${n} ${unit} a week` : "holding steady";
};
/** The advice in words, to the person themselves or, with a name, to their coach. */
export function adviceText(a: Advice, unit: Unit, name?: string) {
  const are = name ? `${name} is` : "You're", their = name ? "their" : "your";
  if (a.kind === "setup") return name ? `${name} has no goal or daily targets saved yet, so there's nothing to compare.` : "Add your goal and daily targets, and check-ins will tell you when to change them.";
  if (a.kind === "young") return "The app only suggests calorie changes for adults, 18 and over.";
  if (a.kind === "wait") return a.ready ? `The app needs two weeks of weigh-ins on the same targets before it suggests a change. That's ${shortDay(a.ready)} at the earliest.` : `The app needs at least ${WEIGH_INS} weigh-ins since the targets were set.`;
  const start = `${are} ${trendText(a.rate, unit)}`;
  if (a.kind === "hold") return `${start}, which fits ${their} goal. No need to change ${whole(a.at.kcal)} kcal.`;
  if (a.kind === "eat") return `${start}. The food log averages ${whole(a.eaten)} kcal a day against a target of ${whole(a.at.kcal)}, so get closer to the target before changing it.`;
  if (a.kind === "low") return `${start}. Calories are already as low as the app will go, so more daily walking or training is the safer change. ${name ? "A dietitian can help too." : "Ask your doctor or a dietitian if you're unsure."}`;
  return `${start}. ${a.to.kcal > a.at.kcal ? "A little more" : "A little less"} food would fit ${their} goal better: ${whole(a.to.kcal)} kcal a day instead of ${whole(a.at.kcal)}.`;
}
