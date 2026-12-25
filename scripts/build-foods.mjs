// Rebuilds src/data/foods.json from the USDA National Nutrient Database, release 28 (public domain).
// Usage: node scripts/build-foods.mjs <folder with FOOD_DES.txt, WEIGHT.txt, NUT_DATA.txt>
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const read = (name) => readFileSync(join(process.argv[2], `${name}.txt`), "latin1").split(/\r?\n/).filter(Boolean)
  .map((line) => line.split("^").map((v) => v.replace(/^~|~$/g, "")));
const nutrients = { 208: 0, 203: 1, 205: 2, 204: 3, 291: 4 }; // kcal, protein, carbs, fat, fibre
const values = new Map(), portions = new Map();
for (const [id, code, value] of read("NUT_DATA")) {
  if (!(code in nutrients)) continue;
  if (!values.has(id)) values.set(id, [null, null, null, null, 0]);
  values.get(id)[nutrients[code]] = Math.round(Number(value) * 10) / 10;
}
const fractions = { 0.25: "¼", 0.5: "½", 0.75: "¾", 0.333: "⅓", 0.33: "⅓", 0.667: "⅔" };
for (const [id, , count, text, weight] of read("WEIGHT")) {
  let amount = Number(count), grams = Number(weight);
  // Drop size and yield details in brackets, which only help in a lab.
  const unit = text.replace(/\s*\((?=[^)]*("|yield|include|approx|about|\d+ (whole|halves|nuts)))[^)]*\)/gi, "").replace(/^serving \d+ servings? per.*/i, "serving")
    .replace(/^tablespoons?\b/, "tbsp").replace(/^teaspoons?\b/, "tsp").replace(/^(potato|serving|avocado|date)\b,? *(large|medium|small)$/i, "$2").replace(/^date, pitted$/, "date")
    .replace(/^avocado, NS.*/, "avocado").replace(/,\s*$/, "").replace(/\s+/g, " ").trim().replace(/^Potato$/, "potato");
  if (!grams || !amount || /^(g|gram|grams|oz|lb|unit|NLEA serving|cubic inch|fruit yields)\b/i.test(unit)) continue;
  // "2 tbsp" and "½ cup" become one tbsp and one cup.
  if (/^(cup|tbsp|tsp|scoop|slices?)\b/.test(unit)) { grams = Math.round((grams / amount) * 10) / 10; amount = 1; }
  const label = amount === 1 ? unit.replace(/^slices$/, "slice") : `${fractions[amount] ?? amount} ${unit}`;
  const list = portions.get(id) ?? portions.set(id, []).get(id);
  if (!list.some((p) => p[0] === label)) list.push([label, grams]);
}
// Whole pieces come before cups of chopped or mashed, and a medium one before the other sizes.
const byEgg = new Set(read("FOOD_DES").filter((f) => /^Egg, /.test(f[2])).map((f) => f[0]));
for (const [id, list] of portions) {
  const eggs = byEgg.has(id);
  const rank = ([label]) => (label === "medium" && !eggs ? 0 : label === "large" && eggs ? 0 : /^(bunch|package|melon|quart|stick|jumbo)\b/.test(label) ? 3 : /^cup\b.*(mash|slic|chop|dice|puree|section|half|halves|crumb|cube|quarter|ball|piece|grated|strip|crust|shred|melt)/.test(label) ? 2 : 1);
  portions.set(id, [...list].sort((a, b) => rank(a) - rank(b)).slice(0, 6));
}
// Plain names for everyday foods, by USDA id.
const everyday = JSON.parse(readFileSync("scripts/everyday-foods.json", "utf8"));
const skip = new Set(["0300", "3500"]); // Baby foods, and a regional list with few complete entries.
const foods = read("FOOD_DES").flatMap(([id, group, name, , , , survey]) => {
  const v = values.get(id);
  if (skip.has(group) || !v || v.slice(0, 4).some((n) => n === null)) return [];
  // The last field marks foods USDA uses in its national eating survey, so everyday ones rank first.
  return [[id, everyday[id] ?? name.replace("broilers or fryers, ", "").replace(/\s+/g, " ").trim(), ...v, portions.get(id) ?? [], everyday[id] ? 2 : survey === "Y" ? 1 : 0]];
});
writeFileSync("src/data/foods.json", `[\n${foods.map((f) => JSON.stringify(f)).join(",\n")}\n]\n`);
console.log(`${foods.length} foods`);
