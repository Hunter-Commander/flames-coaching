import "server-only";
import data from "@/data/foods.json";
import type { Food } from "./food";

type Row = [id: string, name: string, kcal: number, protein: number, carbs: number, fat: number, fibre: number, portions: [string, number][], common: 0 | 1 | 2, known?: string, also?: string];
const rows = data as unknown as Row[];
const byId = new Map(rows.map((r) => [r[0], r]));
const words = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f']/g, "").split(/[^a-z0-9%.]+/).filter(Boolean);
// Everyday names the USDA list spells differently.
const synonyms: Record<string, string> = {
  yoghurt: "yogurt", curd: "yogurt", dahi: "yogurt", prawn: "shrimp", prawns: "shrimp", aubergine: "eggplant", brinjal: "eggplant", courgette: "zucchini",
  chana: "chickpeas", rajma: "kidney", bhindi: "okra", chilli: "chili", capsicum: "pepper", mince: "ground",
  chawal: "rice", aloo: "potato", gobi: "cauliflower", murgh: "chicken", anda: "egg", doodh: "milk", kela: "banana", palak: "spinach", matar: "peas", bhat: "rice",
  porridge: "oatmeal", crisps: "chips", basmati: "white rice", jasmine: "white rice", rocket: "arugula",
};
// What a bare word most likely means on a plate: cooked, and the plain kind.
const plainly: Record<string, string> = {
  rice: "White rice, cooked", "cooked rice": "White rice, cooked", "boiled rice": "White rice, cooked", "steamed rice": "White rice, cooked", chicken: "Chicken breast, cooked", "chicken breast": "Chicken breast, cooked", "chicken thigh": "Chicken thigh, cooked",
  egg: "Egg, boiled", eggs: "Egg, boiled", "boiled eggs": "Egg, boiled", salmon: "Salmon, cooked", yogurt: "Plain yogurt, whole milk", yoghurt: "Plain yogurt, whole milk", curd: "Plain yogurt, whole milk", dahi: "Plain yogurt, whole milk",
  potato: "Potato, boiled", potatoes: "Potato, boiled", broccoli: "Broccoli, cooked", burger: "Hamburger", burgers: "Hamburger", biryani: "Chicken biryani", salad: "Green salad, no dressing", roti: "Roti or chapati, homemade size", chapati: "Roti or chapati, homemade size",
  lentils: "Lentils (dal), cooked", chickpeas: "Chickpeas (chana), cooked", chana: "Chickpeas (chana), cooked", quinoa: "Quinoa, cooked", oats: "Oats, dry", toast: "Toast, white", bread: "White bread", milk: "Whole milk", prawns: "Prawns (shrimp), grilled", prawn: "Prawns (shrimp), grilled", shrimp: "Prawns (shrimp), grilled", paneer: "Fresh white cheese (paneer or queso fresco)", beef: "Beef mince, 10% fat, cooked", steak: "Beef steak, cooked", water: "Water",
  curry: "Chicken curry", sandwich: "Sandwich", soup: "Vegetable soup", pizza: "Pizza, cheese", "ice cream": "Ice cream", paratha: "Paratha", bacon: "Bacon, cooked", spinach: "Spinach, raw",
};
const byName = new Map(rows.filter((r) => r[8] === 2).map((r) => [r[1], r]));
const index = rows.map((r) => ({ row: r, name: words(r[1]), first: words(r[1].split(",")[0]), known: words(r[9] ?? ""), also: words(r[10] ?? "") }));

// For typos: every word in the list, with how often it is used and whether an everyday food has it.
const vocabulary = new Map<string, number>();
for (const { row, name, known } of index) for (const w of [...name, ...known]) if (/^[a-z]{3,}$/.test(w)) vocabulary.set(w, (vocabulary.get(w) ?? 0) + (row[8] === 2 ? 50 : 1));
for (const w of Object.keys(synonyms)) vocabulary.set(w, (vocabulary.get(w) ?? 0) + 50);
const known = [...vocabulary.keys()];

/** Letters to change, add, drop or swap to turn one word into the other. Gives up past `max`. */
function distance(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let before: number[] = [], last = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = last; last = row;
  }
  return last[b.length];
}
/** "chiken brocoli" becomes "chicken broccoli". Words that already lead somewhere stay as they are. */
function correct(q: string) {
  return words(q).map((w) => {
    if (w.length < 5 || !/^[a-z]+$/.test(w) || known.some((k) => k.startsWith(w))) return w;
    const max = w.length > 6 ? 2 : 1;
    let best = w, score = Infinity;
    for (const k of known) {
      const d = distance(w, k, max);
      if (d > max) continue;
      const s = d * 10 + (k[0] === w[0] ? 0 : 6) - Math.log2(vocabulary.get(k)!);
      if (s < score) { score = s; best = k; }
    }
    return best;
  }).join(" ");
}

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
  const found = search(q, limit), fixed = found.length ? q : correct(q);
  return found.length || fixed === q ? found : search(fixed, limit);
}
function search(q: string, limit: number): Food[] {
  const first = byName.get(plainly[words(q).join(" ")] ?? plainly[words(q).map((w) => synonyms[w] ?? w).join(" ")]), list = rank(q, limit + 1).filter((r) => r !== first);
  return (first ? [first, ...list] : list).slice(0, limit).map(toFood);
}
function rank(q: string, limit: number): Row[] {
  const want = words(words(q).map((w) => synonyms[w] ?? w).join(" "));
  const typed = words(q);
  if (!want.length) return [];
  // "eggs" finds "egg" and the other way round.
  const hit = (word: string, w: string) => word.startsWith(w) || (w.length > 3 && w.endsWith("s") && word === w.slice(0, -1)) || (w.length > 4 && w.endsWith("es") && word === w.slice(0, -2));
  const same = (word: string, w: string) => word === w || word === `${w}s` || word === `${w}es` || `${word}s` === w || `${word}es` === w;
  return index.flatMap(({ row, name, first, known, also }) => {
    let score = 0;
    // An everyday name may use the typed word itself, like "dal" or "mince".
    for (const w of row[8] === 2 && typed.every((t) => [...name, ...known].some((n) => hit(n, t))) ? typed : want) {
      if (!name.some((n) => hit(n, w))) {
        // Another name for the same dish, like "chole" or "donut".
        if (known.some((n) => hit(n, w))) { score -= 5; continue; }
        if (!also.some((n) => same(n, w))) return [];
        score += 9; continue;
      }
      if (same(first[0], w)) score -= 6; else if (first.some((n) => same(n, w))) score -= 3;
      if (name.some((n) => same(n, w))) score -= 3;
    }
    if (row[8] === 2 && same(first.at(-1)!, want.at(-1)!)) score -= 3;
    if (row[8]) score -= row[8] === 2 ? 14 : 4; // Everyday foods, then ones in USDA's eating survey.
    if (/[A-Z]{3}/.test(row[1])) score += 5; // Brand names are in capitals.
    if (/, raw|cooked|plain|fresh/.test(row[1])) score -= 1;
    if (/dehydrated|dried|powder|canned|imitation|infant|industrial|fast food|restaurant/i.test(row[1]) && !/dehydrat|dr[iy]|powder|can|fast|restaurant/i.test(q)) score += 4;
    return [{ row, score: score + name.length * 0.35 }];
  }).sort((a, b) => a.score - b.score).slice(0, limit).map((x) => x.row);
}
