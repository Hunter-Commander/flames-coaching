import "server-only";
import type { Allergen, Diet, Eating } from "./diet";
import { scale, total, type Macros, type Meal } from "./food";
import { getUsdaFood } from "./foods";
import { mealShares } from "./intake";

type Kind = "plant" | "dairy" | "egg" | "fish" | "meat";
/** `step` is the smallest sensible change in grams. For things that are counted it is the weight of one, and `one` is what it is called. */
type Ingredient = { id: string; name: string; step: number; kind?: Kind; has?: Allergen[]; one?: [string, string] };
const i = (id: string, name: string, step: number, rest: Omit<Ingredient, "id" | "name" | "step"> = {}): Ingredient => ({ id, name, step, ...rest });

/*
 * `has` errs on the side of leaving a food out: oats are often milled with wheat, and shop bread often holds milk, soy or sesame.
 * Every new food needs its allergens here. There is no beef or pork in the plans.
 */
const pantry = {
  oats: i("08120", "Oats, dry", 10, { has: ["gluten"] }),
  bread: i("18075", "Wholemeal bread", 32, { has: ["gluten", "milk", "soy", "sesame"], one: ["slice", "slices"] }),
  roti: i("51300175", "Roti", 40, { has: ["gluten"], one: ["", ""] }),
  idli: i("55702000", "Idli", 40, { one: ["", ""] }),
  dosa: i("55702100", "Plain dosa", 80, { one: ["", ""] }),
  rice: i("20045", "White rice, cooked", 25), brown: i("20037", "Brown rice, cooked", 25), quinoa: i("20137", "Quinoa, cooked", 25),
  pasta: i("20121", "Pasta, cooked", 25, { has: ["gluten", "egg"] }),
  potato: i("11367", "Potato, boiled", 25), sweet: i("11508", "Sweet potato, baked", 25),
  dal: i("16070", "Lentils (dal), cooked", 25), chana: i("16057", "Chickpeas (chana), cooked", 20), rajma: i("16028", "Kidney beans (rajma), cooked", 20),
  tofu: i("16426", "Tofu, firm", 20, { has: ["soy"] }), tempeh: i("16114", "Tempeh", 20, { has: ["soy", "gluten"] }),
  soyPowder: i("14067", "Soy protein powder", 5, { has: ["soy", "milk"] }), soyMilk: i("16120", "Soy milk", 50, { has: ["soy"] }),
  paneer: i("01228", "Paneer", 10, { kind: "dairy", has: ["milk"] }), greek: i("01256", "Greek yogurt, nonfat", 25, { kind: "dairy", has: ["milk"] }),
  curd: i("01116", "Plain yogurt (curd)", 25, { kind: "dairy", has: ["milk"] }), milk: i("01077", "Whole milk", 50, { kind: "dairy", has: ["milk"] }),
  cottage: i("01016", "Cottage cheese, low fat", 25, { kind: "dairy", has: ["milk"] }), whey: i("95230000", "Whey protein powder", 5, { kind: "dairy", has: ["milk", "soy"] }),
  egg: i("01129", "Eggs", 50, { kind: "egg", has: ["egg"], one: ["", ""] }), white: i("01124", "Egg whites", 33, { kind: "egg", has: ["egg"], one: ["", ""] }),
  chicken: i("05064", "Chicken breast, cooked", 10, { kind: "meat" }), thigh: i("05098", "Chicken thigh, cooked", 10, { kind: "meat" }),
  salmon: i("15237", "Salmon, cooked", 10, { kind: "fish", has: ["fish"] }), cod: i("15016", "Cod, cooked", 10, { kind: "fish", has: ["fish"] }),
  tuna: i("15121", "Tuna, canned in water", 10, { kind: "fish", has: ["fish"] }), prawns: i("15271", "Prawns, cooked", 10, { kind: "fish", has: ["shellfish"] }),
  broccoli: i("11091", "Broccoli, cooked", 25), spinach: i("11457", "Spinach", 25), tomato: i("11529", "Tomato", 25), cucumber: i("11205", "Cucumber", 25),
  carrot: i("11124", "Carrots", 25), peas: i("11313", "Peas, cooked", 20), beans: i("11053", "Green beans, cooked", 25), pepper: i("75122000", "Peppers", 25),
  oil: i("04053", "Olive oil", 2), sunOil: i("04506", "Sunflower oil", 2), ghee: i("01003", "Ghee", 2, { kind: "dairy", has: ["milk"] }), avocado: i("09037", "Avocado", 25),
  hummus: i("16158", "Hummus", 10, { has: ["sesame"] }), peanutButter: i("16098", "Peanut butter", 5, { has: ["peanut"] }), peanuts: i("16390", "Peanuts, roasted", 5, { has: ["peanut"] }),
  almonds: i("12061", "Almonds", 5, { has: ["nut"] }), walnuts: i("12155", "Walnuts", 5, { has: ["nut"] }), pumpkin: i("43101050", "Pumpkin seeds", 5), sunflower: i("43102400", "Sunflower seeds", 5),
  banana: i("09040", "Banana", 118, { one: ["", ""] }), apple: i("09003", "Apple", 182, { one: ["", ""] }), orange: i("09200", "Orange", 131, { one: ["", ""] }),
  berries: i("09316", "Strawberries", 25), mango: i("09176", "Mango", 25),
} satisfies Record<string, Ingredient>;
type Name = keyof typeof pantry;
/** The filling part of a plate. This is what grows for people who need more, not the vegetables or the oil. */
const filling = new Set<Name>(["oats", "rice", "brown", "quinoa", "pasta", "potato", "sweet", "roti", "bread", "idli", "dosa", "chicken", "thigh", "salmon", "cod", "tuna", "prawns", "tofu", "tempeh", "greek", "milk", "soyMilk"]);

/** Each food with its least, usual and most grams for a meal of about 600 kcal, or 300 for a snack. */
type Recipe = { id: string; name: string; how: string; parts: [Name, number, number, number][] };
const r = (id: string, name: string, how: string, ...parts: Recipe["parts"]): Recipe => ({ id, name, how, parts });

const breakfasts = [
  r("oats-yogurt", "Oats with yogurt and banana", "Cook the oats in water, then top with the yogurt, sliced banana and nuts.", ["oats", 30, 60, 110], ["greek", 100, 200, 350], ["banana", 118, 118, 118], ["almonds", 0, 15, 35]),
  r("eggs-toast", "Eggs on toast", "Boil, poach or scramble the eggs and serve on toast with the tomato.", ["egg", 50, 100, 200], ["white", 0, 66, 198], ["bread", 64, 64, 128], ["tomato", 75, 100, 150], ["oil", 0, 4, 10]),
  r("paneer-roti", "Paneer bhurji with roti", "Crumble the paneer into a hot pan with the tomato, peppers and spices.", ["paneer", 60, 70, 120], ["roti", 80, 80, 160], ["tomato", 50, 75, 150], ["pepper", 50, 50, 100], ["greek", 0, 100, 250]),
  r("idli-dal", "Idli with dal", "Steam the idlis. Simmer the cooked dal with water, tomato and sambar spices.", ["idli", 120, 160, 200], ["dal", 75, 175, 275], ["tomato", 50, 75, 100], ["sunOil", 0, 4, 14]),
  r("tofu-toast", "Tofu scramble on toast", "Crumble the tofu into the oil with turmeric and cook with the spinach.", ["tofu", 80, 160, 260], ["bread", 64, 64, 128], ["spinach", 25, 50, 75], ["oil", 0, 4, 10]),
  r("oats-soy", "Protein oats with berries", "Cook the oats in the soy milk, take off the heat and stir in the powder.", ["oats", 30, 60, 110], ["soyMilk", 100, 250, 400], ["soyPowder", 0, 25, 45], ["berries", 75, 100, 150], ["peanutButter", 0, 10, 30]),
  r("dosa-eggs", "Dosa with eggs", "Cook the dosa, then fold the eggs inside with the tomato.", ["dosa", 80, 80, 160], ["egg", 50, 100, 150], ["white", 0, 66, 231], ["tomato", 50, 75, 100]),
  r("quinoa-bowl", "Warm quinoa with banana and seeds", "Warm the quinoa with a splash of water and cinnamon, then add the banana and seeds.", ["quinoa", 100, 200, 375], ["banana", 118, 118, 118], ["pumpkin", 10, 25, 50], ["berries", 50, 75, 150]),
  r("chana-potato", "Chana and potato hash", "Fry the potato and chickpeas in the oil with cumin, then stir in the spinach.", ["chana", 80, 160, 220], ["potato", 100, 125, 275], ["spinach", 25, 50, 100], ["sunOil", 0, 4, 12]),
  r("cottage-fruit", "Cottage cheese with mango and seeds", "Spoon the cottage cheese into a bowl and add the mango and seeds.", ["cottage", 125, 250, 400], ["mango", 75, 175, 250], ["pumpkin", 5, 20, 45]),
];
const mains = [
  r("chicken-rice", "Chicken, rice and broccoli", "Grill or pan-fry the chicken and serve with the rice and broccoli.", ["chicken", 60, 130, 220], ["rice", 75, 200, 375], ["broccoli", 75, 125, 200], ["oil", 2, 8, 16]),
  r("dal-rice", "Dal, rice and green beans", "Temper cumin and garlic in the oil, add the cooked dal and simmer. Serve with the rice.", ["dal", 150, 250, 300], ["rice", 100, 150, 300], ["beans", 75, 100, 150], ["sunOil", 2, 8, 18]),
  r("paneer-peas", "Matar paneer with roti", "Simmer the paneer and peas in the tomato with garam masala. Serve with roti and yogurt.", ["paneer", 60, 80, 130], ["peas", 60, 100, 160], ["tomato", 75, 100, 150], ["roti", 80, 80, 160], ["greek", 0, 125, 300]),
  r("salmon-potato", "Salmon, potatoes and green beans", "Bake the salmon for about 12 minutes and serve with the potatoes and beans.", ["salmon", 60, 130, 200], ["potato", 100, 250, 475], ["beans", 75, 125, 200], ["oil", 0, 2, 12]),
  r("dal-curd", "Dal, brown rice and yogurt", "Temper cumin in the ghee and stir it through the dal. Serve with the rice and yogurt.", ["dal", 125, 200, 275], ["brown", 100, 150, 300], ["greek", 100, 200, 350], ["cucumber", 50, 75, 100], ["ghee", 2, 6, 14]),
  r("rajma-rice", "Rajma, rice and salad", "Simmer the cooked beans in the tomato with rajma spices. Serve with the rice and cucumber.", ["rajma", 140, 220, 280], ["rice", 100, 125, 300], ["tomato", 75, 100, 150], ["cucumber", 75, 75, 100], ["sunOil", 2, 8, 18]),
  r("tofu-stir", "Tofu stir-fry with rice", "Fry the tofu until golden, add the vegetables and season with ginger and garlic.", ["tofu", 100, 180, 300], ["rice", 75, 150, 325], ["pepper", 50, 75, 125], ["broccoli", 75, 100, 150], ["sunOil", 0, 4, 12]),
  r("chicken-curry", "Chicken curry with roti", "Brown the chicken, then simmer in the tomato with your usual curry spices.", ["thigh", 60, 130, 220], ["tomato", 75, 125, 200], ["roti", 80, 80, 160], ["curd", 25, 75, 150], ["sunOil", 0, 4, 12]),
  r("egg-rice", "Egg curry with rice", "Boil the eggs, then simmer in the tomato with curry spices. Add the whites to the sauce to set.", ["egg", 50, 100, 200], ["white", 33, 99, 231], ["rice", 75, 175, 350], ["tomato", 75, 125, 200], ["spinach", 25, 50, 75], ["sunOil", 0, 6, 14]),
  r("chana-quinoa", "Chana salad with quinoa", "Toss everything together with lemon, salt and coriander.", ["chana", 100, 180, 260], ["quinoa", 100, 125, 300], ["cucumber", 75, 75, 100], ["tomato", 50, 75, 100], ["oil", 2, 6, 16]),
  r("prawn-rice", "Garlic prawns with brown rice", "Cook the prawns in the oil with garlic for a few minutes and serve with the rice and peppers.", ["prawns", 80, 160, 260], ["brown", 75, 200, 375], ["pepper", 75, 100, 150], ["oil", 2, 10, 20]),
  r("tuna-pasta", "Tuna and tomato pasta", "Warm the tuna and tomato in the oil and toss with the pasta and spinach.", ["tuna", 60, 130, 220], ["pasta", 75, 200, 350], ["tomato", 100, 150, 200], ["spinach", 25, 50, 75], ["oil", 2, 10, 18]),
  r("paneer-salad", "Paneer tikka with chana salad", "Grill the paneer with tikka spices. Mix the chickpeas, cucumber and yogurt for the side.", ["paneer", 60, 80, 130], ["chana", 60, 120, 240], ["cucumber", 75, 100, 150], ["pepper", 50, 75, 100], ["greek", 50, 125, 300]),
  r("tempeh-sweet", "Tempeh with sweet potato", "Fry the tempeh in the oil until brown and serve with the sweet potato and broccoli.", ["tempeh", 80, 160, 260], ["sweet", 75, 225, 425], ["broccoli", 100, 150, 200], ["oil", 0, 2, 10]),
  r("dal-quinoa", "Dal and spinach with quinoa", "Simmer the dal with the spinach and tomato, then pour over the quinoa.", ["dal", 150, 250, 300], ["quinoa", 100, 125, 275], ["spinach", 50, 75, 100], ["tomato", 50, 75, 100], ["oil", 2, 6, 16]),
  r("cod-dal", "Baked cod with dal and rice", "Bake the cod with lemon for about 10 minutes and serve with the dal and rice.", ["cod", 60, 130, 220], ["dal", 75, 125, 250], ["rice", 100, 125, 300], ["carrot", 50, 75, 100], ["oil", 2, 10, 20]),
  r("chicken-sweet", "Chicken with sweet potato and avocado", "Slice the grilled chicken over the sweet potato, avocado and spinach.", ["chicken", 60, 130, 220], ["sweet", 100, 250, 500], ["avocado", 0, 50, 100], ["spinach", 25, 50, 75]),
  r("rajma-potato", "Rajma-stuffed potatoes", "Fill the hot potatoes with the spiced beans and serve with the carrots.", ["rajma", 140, 220, 280], ["potato", 150, 200, 400], ["carrot", 50, 75, 100], ["oil", 2, 8, 18]),
  r("soy-pulao", "Tofu and pea pulao", "Fry the tofu with whole spices, then fold in the peas and rice.", ["tofu", 100, 180, 300], ["peas", 60, 100, 160], ["brown", 100, 125, 300], ["sunOil", 0, 4, 12]),
];
const snacks = [
  r("yogurt-nuts", "Yogurt with berries and almonds", "Top the yogurt with the berries and nuts.", ["greek", 75, 200, 350], ["berries", 50, 100, 150], ["almonds", 5, 20, 40]),
  r("chana-chaat", "Chana chaat", "Mix the chickpeas with tomato, cucumber, lemon and chaat masala.", ["chana", 60, 120, 240], ["tomato", 25, 50, 75], ["cucumber", 25, 50, 75], ["pumpkin", 0, 10, 25]),
  r("eggs-fruit", "Boiled eggs and an orange", "Boil the eggs for 8 to 10 minutes. Take them with you if you're out.", ["egg", 50, 100, 150], ["white", 0, 33, 132], ["orange", 131, 131, 131]),
  r("apple-pb", "Apple with peanut butter", "Slice the apple and dip it.", ["apple", 182, 182, 182], ["peanutButter", 10, 30, 50]),
  r("hummus-veg", "Hummus with carrots and peppers", "Cut the vegetables into sticks and dip.", ["hummus", 50, 100, 180], ["carrot", 50, 100, 150], ["pepper", 50, 75, 125]),
  r("soy-shake", "Soy banana shake", "Blend until smooth.", ["soyMilk", 150, 250, 400], ["soyPowder", 0, 15, 35], ["banana", 118, 118, 118]),
  r("whey-shake", "Banana protein shake", "Blend until smooth.", ["milk", 100, 200, 400], ["whey", 10, 20, 40], ["banana", 118, 118, 118]),
  r("fruit-seeds", "Banana and pumpkin seeds", "No prep needed.", ["banana", 118, 118, 118], ["pumpkin", 15, 30, 55]),
  r("dal-soup", "Quick dal soup", "Thin the cooked dal with hot water, add the tomato, lemon and pepper, and warm through.", ["dal", 100, 200, 375], ["tomato", 25, 50, 75], ["oil", 0, 4, 12]),
  r("cottage-snack", "Cottage cheese and cucumber", "Season with black pepper and serve with the seeds on top.", ["cottage", 100, 200, 350], ["cucumber", 50, 75, 100], ["sunflower", 5, 15, 35]),
];

const allowed: Record<Diet, Kind[]> = { all: ["plant", "dairy", "egg", "fish", "meat"], fish: ["plant", "dairy", "egg", "fish"], egg: ["plant", "dairy", "egg"], veg: ["plant", "dairy"], vegan: ["plant"] };
const star: Record<Diet, Kind[]> = { all: ["meat", "fish"], fish: ["fish"], egg: ["egg"], veg: [], vegan: [] };
const fits = (e: Eating) => (x: Recipe) => x.parts.every(([n]) => {
  const p: Ingredient = pantry[n];
  return allowed[e.diet].includes(p.kind ?? "plant") && !p.has?.some((a) => e.avoid.includes(a));
});

export type PlanItem = { key: string; name: string; grams: number; amount: string };
export type PlanOption = Macros & { id: string; name: string; how: string; items: PlanItem[] };
export type PlanMeal = { meal: Meal; pick: string; options: PlanOption[] };

const per = new Map(Object.entries(pantry).map(([n, p]) => [n, getUsdaFood(`usda:${p.id}`)!.per]));
const amountText = (p: Ingredient, g: number) => { const n = Math.round(g / p.step); return p.one ? `${n} ${p.one[n === 1 ? 0 : 1]} (${g} g)`.replace("  ", " ") : `${g} g`; };

/** Sizes a recipe to a meal's targets: calories first, then protein, then fat, staying near the usual amounts. */
function size(x: Recipe, goal: Macros, usual: number): PlanOption {
  // Bigger targets get bigger plates, up to about double.
  const big = Math.min(2.2, Math.max(1, goal.kcal / usual));
  const parts = x.parts.map(([n, low, mid, high]) => {
    const p: Ingredient = pantry[n], round = (g: number) => Math.round(g / p.step), more = filling.has(n) ? big : Math.min(big, 1.25), one = scale(per.get(n)!, p.step / 100);
    return { n, p, one, low: Math.min(round(low), round(mid)), mid: round(mid * more), high: Math.max(p.one ? Math.floor(round(high) * Math.min(more, 1.5)) : round(high * more), 1) };
  });
  const sum = (at: number[]) => total(at.map((c, k) => scale(parts[k].one, c)));
  const cost = (at: number[]) => {
    const m = sum(at), off = (k: keyof Macros) => (m[k] - goal[k]) / Math.max(goal[k], 1), protein = off("protein");
    return 8 * off("kcal") ** 2 + (protein < 0 ? 4 : 1) * protein ** 2 + 0.4 * off("fat") ** 2 + 0.02 * at.reduce((s, c, k) => s + ((c - parts[k].mid) / Math.max(parts[k].mid, 1)) ** 2, 0);
  };
  let best = parts.map((p) => Math.min(p.high, p.mid)), least = cost(best);
  // Change one or two foods at a time for as long as that helps.
  for (let turn = 0; turn < 80; turn++) {
    let next: number[] | null = null;
    for (let a = 0; a < parts.length; a++) for (let b = a; b < parts.length; b++) for (const da of [-3, -1, 1, 3]) for (const db of a === b ? [0] : [-3, -1, 1, 3]) {
      const at = [...best];
      at[a] += da; at[b] += db;
      if ([a, b].some((k) => at[k] < parts[k].low || at[k] > parts[k].high)) continue;
      const c = cost(at);
      if (c < least - 1e-9) { least = c; next = at; }
    }
    if (!next) break;
    best = next;
  }
  return {
    id: x.id, name: x.name, how: x.how, ...sum(best),
    items: parts.flatMap((p, k) => (best[k] ? [{ key: `usda:${p.p.id}`, name: p.p.name, grams: best[k] * p.p.step, amount: amountText(p.p, best[k] * p.p.step) }] : [])),
  };
}

/** Meals for a day that fit someone's targets and what they eat. `picks` are the ones they swapped to. A new day starts from different meals. */
export function planDay(targets: Macros, eating: Eating, day: string, picks: Partial<Record<Meal, string>> = {}): PlanMeal[] {
  const ok = fits(eating), main = mains.filter(ok), date = Math.floor(Date.parse(day) / 864e5);
  // Lunch and dinner draw from different halves, so a day never has the same meal twice.
  const pools: Record<Meal, Recipe[]> = { breakfast: breakfasts.filter(ok), lunch: main.filter((_, k) => k % 2 === 0), dinner: main.filter((_, k) => k % 2 === 1), snacks: snacks.filter(ok) };
  return mealShares.map(([meal, part]) => {
    const goal = scale(targets, part), all = pools[meal].map((x) => size(x, goal, meal === "snacks" ? 300 : 600));
    const miss = (o: PlanOption) => Math.abs(o.kcal / goal.kcal - 1) * 2 + Math.max(0, 1 - o.protein / Math.max(goal.protein, 1));
    // Start from the meals that match well. The rest stay one swap away.
    const good = all.filter((o) => miss(o) < 0.25), rest = all.filter((o) => !good.includes(o)).sort((a, b) => miss(a) - miss(b));
    const turn = (list: PlanOption[]) => { const n = list.length ? date % list.length : 0; return [...list.slice(n), ...list.slice(0, n)]; };
    // Lunch and dinner open with what they eat that others don't, so someone who eats chicken isn't handed dal every day.
    const main = (o: PlanOption) => (meal === "lunch" || meal === "dinner") && mains.find((x) => x.id === o.id)!.parts.some(([n]) => star[eating.diet].includes((pantry[n] as Ingredient).kind ?? "plant"));
    const options = [...turn(good.filter(main)), ...turn(good.filter((o) => !main(o))), ...rest];
    return { meal, options, pick: options.some((o) => o.id === picks[meal]) ? picks[meal]! : options[0].id };
  });
}
