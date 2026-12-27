/** Shared by the browser and the server. The food list itself is in foods.ts. */
export type Macros = { kcal: number; protein: number; carbs: number; fat: number };
export const MEALS = ["breakfast", "lunch", "dinner", "snacks"] as const;
export type Meal = (typeof MEALS)[number];
export const mealNames: Record<Meal, string> = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", snacks: "Snacks" };

/** `per` holds the values one unit is a multiple of: 100 g or ml for listed foods, a serving for your own. */
export type Food = { key: string; name: string; per: Macros; units: { label: string; factor: number }[] };
export type MealItem = Macros & { foodKey: string | null; name: string; amount: number; unit: string };

export const scale = (m: Macros, by: number): Macros => ({ kcal: m.kcal * by, protein: m.protein * by, carbs: m.carbs * by, fat: m.fat * by });
export const total = (list: Macros[]): Macros => list.reduce((a, b) => ({
  kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat,
}), { kcal: 0, protein: 0, carbs: 0, fat: 0 });
export const macrosFor = (food: Food, amount: number, unit: string) => {
  const u = food.units.find((x) => x.label === unit);
  return u ? scale(food.per, amount * u.factor) : null;
};
export const whole = (n: number) => Math.round(n).toLocaleString("en");
export function formatAmount(amount: number, unit: string) {
  const n = Math.round(amount * 100) / 100;
  if (unit === "g" || unit === "ml" || unit === "oz") return `${n} ${unit}`;
  if (n === 1) return /^[\d¼½¾⅓⅔]/.test(unit) ? unit : `1 ${unit}`;
  return `${n} × ${unit}`;
}
export const parseNumber = (text: string) => {
  const n = Number(text.replace(",", "."));
  return text.trim() && Number.isFinite(n) && n >= 0 ? n : null;
};
export const isDay = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day)) && new Date(day).toISOString().startsWith(day);

/* ---------- Targets ---------- */

export type Target = Macros & { coachId: string | null; setAt: Date | null };

export type Goal = "lose" | "keep" | "gain";
export const activities = [
  { id: "low", name: "Mostly sitting", factor: 1.2 }, { id: "light", name: "Training 1-3 days a week", factor: 1.375 },
  { id: "medium", name: "Training 3-5 days a week", factor: 1.55 }, { id: "high", name: "Training 6-7 days a week", factor: 1.725 },
] as const;
export type Body = { sex: "male" | "female"; age: number; cm: number; kg: number; activity: number; goal: Goal };

/**
 * Daily targets from the Mifflin-St Jeor equation times an activity factor.
 * `steady` is what keeps their weight the same. Never goes below resting needs, and never suggests a deficit to someone already underweight.
 */
/** Calories the body uses at rest (Mifflin-St Jeor). */
export const restingKcal = (b: Pick<Body, "sex" | "age" | "cm" | "kg">) => 10 * b.kg + 6.25 * b.cm - 5 * b.age + (b.sex === "male" ? 5 : -161);
export function suggestTargets(b: Body): Macros & { held: boolean; steady: number } {
  const resting = restingKcal(b);
  const daily = resting * b.activity, held = b.goal === "lose" && b.kg / (b.cm / 100) ** 2 < 18.5;
  const goal = held ? "keep" : b.goal;
  const kcal = Math.round(Math.max(resting, daily * { lose: 0.82, keep: 1, gain: 1.1 }[goal]) / 10) * 10;
  // Protein goes by body weight, capped at 30% of calories so it stays sensible at higher weights.
  const protein = Math.round(Math.min(b.kg * (goal === "lose" ? 2 : 1.8), (kcal * 0.3) / 4));
  const fat = Math.round((kcal * 0.27) / 9);
  return { kcal, protein, fat, carbs: Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4)), held, steady: Math.round(daily / 10) * 10 };
}
