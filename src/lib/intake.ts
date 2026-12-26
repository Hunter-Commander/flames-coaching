import { z } from "zod";
import { activities, suggestTargets, type Goal, type Macros, type Meal } from "./food";

export const goals: { id: Goal; name: string; detail: string }[] = [
  { id: "lose", name: "Lose fat", detail: "A little less food than you burn, with more protein." },
  { id: "gain", name: "Build muscle", detail: "A little more food than you burn." },
  { id: "keep", name: "Stay the same", detail: "Keep your weight steady and get fitter." },
];
export const activityDetail: Record<(typeof activities)[number]["id"], string> = {
  low: "Desk work, little exercise", light: "Some training, mostly sitting", medium: "Regular training", high: "Hard training or a physical job",
};

/** What the welcome page asks. Height and weight are always kept in cm and kg. */
export const intakeInput = z.object({
  name: z.string().trim().min(1).max(80),
  age: z.number().int().min(13).max(100),
  sex: z.enum(["male", "female"]),
  cm: z.number().min(120).max(230),
  kg: z.number().min(30).max(300),
  activity: z.enum(activities.map((a) => a.id)),
  goal: z.enum(["lose", "keep", "gain"]),
  share: z.boolean(),
  unit: z.enum(["kg", "lb"]),
});
export type IntakeInput = z.infer<typeof intakeInput>;
export type Details = Omit<IntakeInput, "name" | "unit">;

/** The formula is made for adults, so younger people get no numbers from it. */
export const ADULT = 18;
export const planFor = (d: Pick<Details, "age" | "sex" | "cm" | "kg" | "activity" | "goal">) =>
  d.age < ADULT ? null : suggestTargets({ ...d, activity: activities.find((a) => a.id === d.activity)!.factor });
export type Estimate = NonNullable<ReturnType<typeof planFor>>;

/** `kept` names the coach whose targets were left as they were. */
export type Saved = { ok: true; targets: Macros | null; estimate: Estimate | null; kept: string | null } | { ok: false; error: string };

/** How a day's targets spread over its meals. */
export const mealShares: [Meal, number][] = [["breakfast", 0.25], ["lunch", 0.3], ["dinner", 0.3], ["snacks", 0.15]];

/** Kilograms a week, from the usual 7,700 kcal in a kilogram of body fat. */
export const weeklyChange = (e: Estimate) => ((e.kcal - e.steady) * 7) / 7700;
export const heightText = (cm: number, unit: "kg" | "lb") => {
  if (unit === "kg") return `${Math.round(cm)} cm`;
  const inches = Math.round(cm / 2.54);
  return `${Math.floor(inches / 12)} ft ${inches % 12} in`;
};
