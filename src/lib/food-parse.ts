import type { Food } from "./food";

/** What someone typed, like "2 roti" or "200g paneer": how much, in which unit, of what. */
export type Typed = { amount: number | null; unit: string | null; name: string };

const units: Record<string, string> = {
  g: "g", gm: "g", gms: "g", gr: "g", gram: "g", grams: "g", kg: "kg", kgs: "kg", kilo: "kg", kilos: "kg", ml: "ml", l: "l", ltr: "l", litre: "l", litres: "l", liter: "l", liters: "l",
  oz: "oz", ounce: "oz", ounces: "oz", lb: "lb", lbs: "lb", pound: "lb", pounds: "lb",
  cup: "cup", cups: "cup", tbsp: "tbsp", tbsps: "tbsp", tablespoon: "tbsp", tablespoons: "tbsp", tsp: "tsp", tsps: "tsp", teaspoon: "tsp", teaspoons: "tsp", spoon: "tbsp", spoons: "tbsp",
  bowl: "bowl", bowls: "bowl", katori: "katori", katoris: "katori", glass: "glass", glasses: "glass", mug: "cup", mugs: "cup",
  slice: "slice", slices: "slice", scoop: "scoop", scoops: "scoop", piece: "piece", pieces: "piece", pc: "piece", pcs: "piece", pce: "piece", can: "can", cans: "can", bottle: "bottle", bottles: "bottle", shot: "shot", shots: "shot", bar: "bar", bars: "bar", serving: "serving", servings: "serving", plate: "serving", plates: "serving", portion: "serving", portions: "serving",
  small: "small", medium: "medium", large: "large", handful: "handful", handfuls: "handful",
};
const numbers: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, half: 0.5, quarter: 0.25 };
const fractions: Record<string, string> = { "½": "1/2", "¼": "1/4", "¾": "3/4", "⅓": "1/3", "⅔": "2/3" };
const NUM = String.raw`(?:\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?|\.\d+)`, WORD = Object.keys(numbers).join("|"), UNIT = Object.keys(units).sort((a, b) => b.length - a.length).join("|");

function read(text: string) {
  const word = numbers[text.toLowerCase()];
  if (word) return word;
  const n = text.trim().split(/\s+/).reduce((sum, part) => {
    const [top, bottom] = part.replace(",", ".").split("/").map(Number);
    return sum + (bottom === undefined ? top : bottom ? top / bottom : NaN);
  }, 0);
  return n > 0 && n <= 10000 ? n : null;
}

function readOne(text: string): Typed {
  const t = text.trim().replace(/\s+/g, " ");
  // Only an amount so far: the food is still being typed.
  if (new RegExp(String.raw`^${NUM}\s*(${UNIT})?$`, "i").test(t)) return { amount: null, unit: null, name: "" };
  // "200 g paneer", "2 large eggs", "half a cup of oats"
  const front = t.match(new RegExp(String.raw`^(?:(${NUM})(?:\s*x\s+)?|(${WORD})(?=\s))\s*(?:(?:an?|of)\s+)?(?:(${UNIT})\b\.?)?\s*(?:of\s+)?(.*)$`, "i"));
  if (front && (front[1] || front[2])) {
    const name = front[4].trim();
    // "7up" and "100% juice" are names, not amounts.
    if (name && !/^(%|[a-z])/i.test(t.slice(front[1]?.length ?? 99)) || (name && front[3]) || (name && front[2])) return { amount: read(front[1] ?? front[2]), unit: front[3] ? units[front[3].toLowerCase()] : null, name };
  }
  // "paneer 200g", "roti x2", "egg 3"
  const back = t.match(new RegExp(String.raw`^(.*?\D)(?:[\s,:-]*\bx\s*|[\s,:-]*\b)(${NUM})\s*(${UNIT})?s?\.?$`, "i"));
  if (back) return { amount: read(back[2]), unit: back[3] ? units[back[3].toLowerCase()] : null, name: back[1].replace(/\s+x$/i, "").trim() };
  return { amount: null, unit: null, name: t };
}

/** Splits a whole meal into foods. "and" only splits before another amount, so "mac and cheese" stays one food. */
export function readFoods(text: string): Typed[] {
  const plain = text.replace(/[½¼¾⅓⅔]/g, (c) => ` ${fractions[c]}`).replace(/(\d)\s*[×*]\s*/g, "$1 x ");
  return plain.split(new RegExp(String.raw`\n|;|\+|&|,(?!\d)|\s+(?:and|with|plus)\s+(?=(?:${NUM}|(?:${WORD})\s))`, "i"))
    .map((s) => s.trim()).filter(Boolean).slice(0, 12).map(readOne).filter((t) => t.name);
}

const ml: Record<string, number> = { tsp: 4.93, tbsp: 14.79, cup: 236.6, bowl: 236.6, glass: 236.6, katori: 150, ml: 1, l: 1000 };
const isVolume = (label: string) => /^(cup|tbsp|tsp|fl oz|ml|quart)\b/.test(label), isWeight = (label: string) => label === "g" || label === "oz";
const round = (n: number) => Math.round(n * 100) / 100;

/** The amount in one of this food's own units. Without an amount, one usual helping. */
export function amountOf(food: Food, { amount, unit }: Pick<Typed, "amount" | "unit">): { n: number; unit: string } {
  const list = food.units, first = list[0], find = (word: string) => list.find((u) => new RegExp(String.raw`(^|\W)${word}s?(\W|$)`, "i").test(u.label));
  const small = list.find((u) => u.label === "g") ?? list.find((u) => u.label === "ml");
  const usual = first === small ? { n: 100, unit: first.label } : { n: 1, unit: first.label };
  if (amount === null) return usual;
  if (small && unit && unit in { g: 1, kg: 1, lb: 1, oz: 1 }) return { n: round(amount * { g: 1, kg: 1000, lb: 453.6, oz: 28.35 }[unit as "g"]), unit: small.label };
  if (unit === "glass" && /wine/i.test(food.name)) {
    const pour = list.find((u) => /^(glass|serving)/.test(u.label));
    if (pour) return { n: amount, unit: pour.label };
  }
  if (unit && unit in ml) {
    const same = list.find((u) => u.label.startsWith(unit));
    if (same) return { n: amount, unit: same.label };
    // Work out how heavy a cup is from any spoon or cup this food does list. Otherwise count it like water.
    const known = list.find((u) => /^(cup|tbsp|tsp)\b/.test(u.label)), each = known ? known.factor / ml[known.label.match(/^[a-z]+/)![0]] : (small?.factor ?? first.factor / 100);
    // A glass or bowl is about a cup.
    const cup = list.find((u) => u.label.startsWith("cup"));
    if (cup && (unit === "glass" || unit === "bowl")) return { n: amount, unit: cup.label };
    if (small) return { n: Math.round((amount * ml[unit] * each) / small.factor), unit: small.label };
  }
  const named = unit && find(unit);
  if (named) return { n: amount, unit: named.label };
  // "rice 200" means grams. Nobody eats 200 cups.
  if (!unit && amount >= 25 && small) return { n: amount, unit: small.label };
  // "1 pizza" is the whole pizza, "1 slice" is a slice.
  const all = !unit && /^pizza/i.test(food.name) && list.find((u) => /^medium pizza/.test(u.label));
  if (all) return { n: amount, unit: all.label };
  const piece = list.find((u) => !isVolume(u.label) && !isWeight(u.label)) ?? first;
  return piece === small ? { n: round(amount * 100), unit: piece.label } : { n: amount, unit: piece.label };
}
