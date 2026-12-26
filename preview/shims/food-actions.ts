// Same functions as src/lib/food-actions.ts, writing the sample data.
import { macrosFor, scale, type Meal, type MealItem } from "@/lib/food";
import { readCode } from "@/lib/barcode";
import { addDays } from "@/lib/stats";
import { findFood } from "./food-queries";
import { go, refresh } from "./navigation";
import { persist, state, uid } from "./store";
export type Place = { day: string; meal: Meal };
const fail = (error: string) => ({ ok: false as const, error });
const done = () => { persist(); refresh(); return { ok: true as const }; };
const items = (w: Place) => state.entries.filter((e) => e.day === w.day && e.meal === w.meal);
const plain = ({ foodKey, name, amount, unit, kcal, protein, carbs, fat }: MealItem) => ({ foodKey, name, amount, unit, kcal, protein, carbs, fat });
const put = (w: Place, list: MealItem[]) => { const at = Date.now(); state.entries.push(...list.map((i, n) => ({ ...plain(i), ...w, id: uid(), createdAt: new Date(at + n) }))); return done(); };
export async function saveTargets(t: any) {
  if (!(t.kcal >= 800 && t.kcal <= 10000)) return fail("Check the numbers. Calories need to be between 800 and 10,000.");
  state.targets = { ...t, coachId: null, setAt: new Date() }; persist(); go("/food"); return { ok: true as const };
}
export async function addFood(w: Place, key: string, n: number, unit: string) {
  const food = await findFood("", key), values = food && macrosFor(food, n, unit);
  return food && values ? put(w, [{ ...values, foodKey: key, name: food.name, amount: n, unit }]) : fail("That food is no longer available.");
}
export async function addFoods(w: Place, list: { key: string; n: number; unit: string }[]) {
  const all = await Promise.all(list.map(async ({ key, n, unit }) => { const food = (await findFood("", key))!; return { ...macrosFor(food, n, unit)!, foodKey: key, name: food.name, amount: n, unit }; }));
  return put(w, all);
}
export const quickAdd = async (w: Place, q: any) => put(w, [{ ...q, name: q.name.trim() || "Quick add", foodKey: null, amount: 1, unit: "serving" }]);
export const repeatEntry = async (w: Place, id: string) => put(w, state.entries.filter((e) => e.id === id));
export async function changeAmount(id: string, n: number) { state.entries = state.entries.map((e) => (e.id === id ? { ...e, amount: n, ...scale(e, n / e.amount) } : e)); return done(); }
export async function deleteEntry(id: string) { state.entries = state.entries.filter((e) => e.id !== id); return done(); }
export async function copyYesterday(w: Place) { const list = items({ ...w, day: addDays(w.day, -1) }); return list.length ? put(w, list) : fail("Nothing was logged for this meal the day before."); }
export async function saveMeal(w: Place, name: string) { state.saved.push({ id: uid(), name: name.trim(), items: items(w).map(plain) }); return done(); }
export async function logSavedMeal(w: Place, id: string) { return put(w, state.saved.find((m) => m.id === id)!.items); }
export async function deleteSavedMeal(id: string) { state.saved = state.saved.filter((m) => m.id !== id); return done(); }
export async function createFood(f: any) { const id = uid(); state.own.push({ id, ...f, name: f.name.trim(), barcode: readCode(f.barcode ?? "") }); done(); return { ok: true as const, key: `own:${id}` }; }
// The preview can't reach the product list, so it knows one made-up product and anything you add.
export async function lookUpBarcode(text: string, format?: string) {
  const code = readCode(text, format);
  if (!code) return { found: "bad" as const };
  const own = state.own.findLast((f) => f.barcode === code);
  const food = own ? await findFood("", `own:${own.id}`) : code === "2000000000015" ? await findFood("", `off:${code}`) : undefined;
  return food ? { found: "yes" as const, food } : { found: "no" as const, code, name: "" };
}
export async function deleteFood(key: string) { state.own = state.own.filter((f) => `own:${f.id}` !== key); return done(); }
