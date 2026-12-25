// Same functions as src/lib/food-queries.ts, reading the sample data.
import type { Food } from "@/lib/food";
import { getUsdaFood } from "@/lib/foods";
import { state, type OwnFood } from "./store";
const newest = () => [...state.entries].sort((a, b) => +b.createdAt - +a.createdAt);
export const getTargets = async (who: string) => (state.social.clients.some((c) => c.id === who) ? { kcal: 2300, protein: 160, carbs: 230, fat: 75 } : state.targets);
export const getEntries = async (_: string, day: string) => newest().reverse().filter((e) => e.day === day);
export async function getFoodDays(who: string, from: string, to: string) {
  const client = state.social.clients.find((c) => c.id === who);
  if (client) return client.food.filter((d) => d.day >= from && d.day <= to);
  const out = new Map<string, { day: string; kcal: number; protein: number }>();
  for (const e of state.entries) if (e.day >= from && e.day <= to) {
    const d = out.get(e.day) ?? { day: e.day, kcal: 0, protein: 0 };
    out.set(e.day, { ...d, kcal: d.kcal + e.kcal, protein: d.protein + e.protein });
  }
  return [...out.values()];
}
const ownToFood = (r: OwnFood): Food => ({
  key: `own:${r.id}`, name: r.name, per: { kcal: r.kcal, protein: r.protein, carbs: r.carbs, fat: r.fat },
  units: [{ label: r.serving, factor: 1 }, ...(r.grams ? [{ label: "g", factor: 1 / r.grams }] : [])],
});
export const getOwnFoods = async (_: string) => state.own.map(ownToFood);
const sample: Food = { key: "off:2000000000015", name: "Sample granola (made up)", per: { kcal: 440, protein: 10, carbs: 62, fat: 16 }, units: [{ label: "serving", factor: 0.45 }, { label: "g", factor: 0.01 }] };
export const findFood = async (_: string, key: string) => (key === sample.key ? sample : undefined) ?? getUsdaFood(key) ?? state.own.map(ownToFood).find((f) => f.key === key);
export async function getRecentFoods(_: string) {
  const seen = new Set<string>();
  return newest().filter((e) => !seen.has(e.foodKey ?? e.name) && !!seen.add(e.foodKey ?? e.name)).slice(0, 25).map((e) => ({ ...e, food: e.foodKey ? getUsdaFood(e.foodKey) : undefined }));
}
export const getSavedMeals = async (_: string) => state.saved;
