// Rebuilds src/data/foods.json from two public domain USDA tables: single foods from the National Nutrient
// Database, release 28, and cooked dishes from FNDDS 2021-2023 (the "survey foods" CSV of FoodData Central).
// Usage: node scripts/build-foods.mjs <folder with FOOD_DES.txt, WEIGHT.txt, NUT_DATA.txt> <folder with food.csv, food_portion.csv ...>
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
for (const [id, list] of portions) portions.set(id, list.map(([label, grams]) => {
  // "2 cookies" becomes one cookie, so that typing 2 doesn't log four.
  const many = label.match(/^(\d+) ([a-z]+[^s])s?$/i), tidy = label.replace(/ without refuse$/, "").replace(/ not packed$/, "");
  return many && !/oz$/.test(many[2]) && Number(many[1]) > 1 ? [many[2].replace(/ie$/, label.includes("cookie") ? "ie" : "y").toLowerCase(), Math.round((grams / many[1]) * 10) / 10] : [tidy, grams];
}).filter(([label], i, all) => all.findIndex((p) => p[0] === label) === i));
const everyday = JSON.parse(readFileSync("scripts/everyday-foods.json", "utf8"));
const skip = new Set(["0300", "3500"]); // Baby foods, and a regional list with few complete entries.
const foods = read("FOOD_DES").flatMap(([id, group, name, , , , survey]) => {
  const v = values.get(id);
  if (skip.has(group) || !v || v.slice(0, 4).some((n) => n === null)) return [];
  // The last field marks foods USDA uses in its national eating survey, so everyday ones rank first.
  return [[id, everyday[id] ?? name.replace("broilers or fryers, ", "").replace(/\s+/g, " ").trim(), ...v, portions.get(id) ?? [], everyday[id] ? 2 : survey === "Y" ? 1 : 0]];
});

/* Dishes */
const csv = (name) => {
  const rows = readFileSync(join(process.argv[3], `${name}.csv`), "utf8").split(/\r?\n/).filter(Boolean).map((line) => [...line.matchAll(/"((?:[^"]|"")*)"(?:,|$)/g)].map((m) => m[1].replace(/""/g, '"')));
  const head = rows.shift();
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
};
const group = (rows, key) => { const m = new Map(); for (const r of rows) (m.get(r[key]) ?? m.set(r[key], []).get(r[key])).push(r); return m; };
const dishes = JSON.parse(readFileSync("scripts/everyday-dishes.json", "utf8")), used = new Set();
const code = group(csv("survey_fndds_food"), "fdc_id"), sizes = group(csv("food_portion"), "fdc_id"), content = group(csv("food_nutrient"), "fdc_id");
const alsoCalled = group(csv("food_attribute").filter((a) => a.food_attribute_type_id === "1001"), "fdc_id");
const tidy = (text) => text.replace(/^1 /, "").replace(/, any size|\s*\/ ?(large|individual|slider|bite size)\b|(small|medium)( or |\/)(?=regular)/g, "").replace(/ \((?![^)]*(oz|ml|"))[^)]*\)/g, "").replace(/ \((approx )?([^)]*)\)$/, " ($2)").replace(/^tablespoon/, "tbsp").replace(/^teaspoon/, "tsp").replace(" chappatti or roti", "").replace(/^item\b/, "piece").replace(/, NFS| \([^)]*dia[^)]*\)/g, "").trim();
const cooked = csv("food").flatMap(({ fdc_id: id, description, food_category_id: category }) => {
  // Baby foods, ingredients that nobody eats alone, and records of what a survey answer left out.
  if ((/^9/.test(category) && category !== "9802") || /\bNS as to\b|as ingredient|^Topping|^Cheese, paneer$|school|infant|baby/i.test(description)) return [];
  const v = [null, null, null, null, 0];
  for (const n of content.get(id) ?? []) if (n.nutrient_id in nutrients) v[nutrients[n.nutrient_id]] = Math.round(Number(n.amount) * 10) / 10;
  if (v.slice(0, 4).some((n) => n === null)) return [];
  const known = dishes[description], raw = (sizes.get(id) ?? []).map((p) => [p.portion_description, Number(p.gram_weight)]);
  const usual = raw.find((p) => p[0] === "Quantity not specified")?.[1];
  const list = [];
  for (const [text, grams] of raw) {
    if (!grams || !/^1 /.test(text) || /inch\b(?!.*(dia|long|square))|yields|guideline|ice\)|not eaten|amount|100 calorie|^1 oz/i.test(text)) continue;
    const label = tidy(text);
    if (label && !list.some((p) => p[0] === label)) list.push([label, grams]);
  }
  // The size USDA assumes when nobody says how much they had comes first, then whole pieces, then cups.
  const rank = ([label, grams]) => (known?.[1] && label.startsWith(known[1]) ? -2 : 0) + (/^(cup|tbsp|tsp|fl oz)\b/.test(label) ? 2 : 0) + (/miniature|bite|slider|snack|extra|child|cocktail/.test(label) ? 3 : 0) + (grams === usual ? -1 : /^(medium|regular)/.test(label) ? -0.5 : 0);
  list.sort((a, b) => rank(a) - rank(b));
  const portions = list.slice(0, 5);
  if (usual && !portions.some((p) => p[1] === usual)) portions.splice(portions.length && rank(portions[0]) < 1 ? 1 : 0, 0, ["usual serving", usual]);
  if (known) used.add(description);
  const names = (alsoCalled.get(id) ?? []).map((a) => a.value).filter((t) => t.length < 28 && !/\b(NS|NFS|any|other|made|with|without|from|types?|size|style|added|and|or|all|regular|frozen|plain|fresh)\b|\d/i.test(t));
  const name = known?.[0] ?? description.replace(/, NFS\b/, "").replace(/ \/ /g, "/").trim();
  return [[code.get(id)[0].food_code, name, ...v, portions, known ? 2 : /, NFS\b/.test(description) ? 1 : 0, known?.[2] ?? "", names.join(" ")]];
});
for (const d of Object.keys(dishes)) if (!used.has(d)) console.warn(`Not found: ${d}`);
// The dish table repeats many single foods. Keep the first copy of each name.
const names = new Set(foods.map((f) => f[1].toLowerCase()));
for (const dish of cooked) if (dish[8] === 2 || !names.has(dish[1].toLowerCase())) { names.add(dish[1].toLowerCase()); foods.push(dish); }
writeFileSync("src/data/foods.json", `[\n${foods.map((f) => JSON.stringify(f)).join(",\n")}\n]\n`);
console.log(`${foods.length} foods`);
