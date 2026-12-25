import "server-only";
import data from "@/data/foods.json";
import type { Food } from "./food";

type Row = [id: string, name: string, kcal: number, protein: number, carbs: number, fat: number, fibre: number, portions: [string, number][], common: 0 | 1 | 2];
const rows = data as unknown as Row[];
const byId = new Map(rows.map((r) => [r[0], r]));
const words = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f']/g, "").split(/[^a-z0-9%.]+/).filter(Boolean);
// Everyday names the USDA list spells differently.
const synonyms: Record<string, string> = {
  yoghurt: "yogurt", curd: "yogurt", dahi: "yogurt", prawn: "shrimp", prawns: "shrimp", aubergine: "eggplant", brinjal: "eggplant", courgette: "zucchini",
  dal: "lentils", daal: "lentils", chana: "chickpeas", rajma: "kidney", bhindi: "okra", chilli: "chili", capsicum: "pepper", mince: "ground",
  porridge: "oatmeal", crisps: "chips", basmati: "white rice", jasmine: "white rice", rocket: "arugula",
};
const index = rows.map((r) => ({ row: r, name: words(r[1]), first: words(r[1].split(",")[0]) }));

const toFood = ([id, name, kcal, protein, carbs, fat, , portions]: Row): Food => ({
  key: `usda:${id}`, name, per: { kcal, protein, carbs, fat },
  units: [...portions.map(([label, grams]) => ({ label, factor: grams / 100 })), { label: "g", factor: 0.01 }, { label: "oz", factor: 0.283495 }],
});
export const getUsdaFood = (key: string) => {
  const row = key.startsWith("usda:") ? byId.get(key.slice(5)) : undefined;
  return row ? toFood(row) : undefined;
};
export const foodCount = rows.length;

export function searchFoods(q: string, limit = 40): Food[] {
  const want = words(words(q).map((w) => synonyms[w] ?? w).join(" "));
  const typed = words(q);
  if (!want.length) return [];
  // "eggs" finds "egg" and the other way round.
  const hit = (word: string, w: string) => word.startsWith(w) || (w.length > 3 && w.endsWith("s") && word === w.slice(0, -1)) || (w.length > 4 && w.endsWith("es") && word === w.slice(0, -2));
  const same = (word: string, w: string) => word === w || word === `${w}s` || word === `${w}es` || `${word}s` === w || `${word}es` === w;
  return index.flatMap(({ row, name, first }) => {
    let score = 0;
    // An everyday name may use the typed word itself, like "dal" or "mince".
    for (const w of row[8] === 2 && typed.every((t) => name.some((n) => hit(n, t))) ? typed : want) {
      if (!name.some((n) => hit(n, w))) return [];
      if (same(first[0], w)) score -= 6; else if (first.some((n) => same(n, w))) score -= 3;
      if (name.some((n) => same(n, w))) score -= 3;
    }
    if (row[8] === 2 && same(first.at(-1)!, want.at(-1)!)) score -= 3;
    if (row[8]) score -= row[8] === 2 ? 14 : 4; // Everyday foods, then ones in USDA's eating survey.
    if (/[A-Z]{3}/.test(row[1])) score += 5; // Brand names are in capitals.
    if (/, raw|cooked|plain|fresh/.test(row[1])) score -= 1;
    if (/dehydrated|dried|powder|canned|imitation|infant|industrial|fast food|restaurant/i.test(row[1]) && !/dehydrat|dr[iy]|powder|can|fast|restaurant/i.test(q)) score += 4;
    return [{ row, score: score + name.length * 0.35 }];
  }).sort((a, b) => a.score - b.score).slice(0, limit).map((x) => toFood(x.row));
}
