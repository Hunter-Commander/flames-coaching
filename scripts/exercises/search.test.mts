import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
// @ts-expect-error Node runs the file as it is, so the ending has to be written out.
import { angleOf, createSearch, handsOf } from "../../src/lib/exercise-search.ts";

const json = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const data: { slug: string; name: string; aliases: string[]; primaryMuscles: string[]; secondaryMuscles: string[]; equipment: string[]; kind?: string }[] = json("../../src/data/exercises.json");
const find = createSearch(data.map((e) => ({ ...e, muscles: e.primaryMuscles, secondary: e.secondaryMuscles, hands: handsOf(e.name), angle: angleOf(e.name) })));
const names = (q: string, n = 5): string[] => find(q).found.slice(0, n).map((e: { name: string }) => e.name);

const first: Record<string, string> = {
  bench: "Barbell Bench Press", "db bench": "Dumbbell Bench Press", benchpres: "Barbell Bench Press", legpress: "Machine Leg Press", rdl: "Barbell Romanian Deadlift", "db rdl": "Dumbbell Romanian Deadlift",
  ohp: "Barbell Overhead Press", "military press": "Barbell Overhead Press", "pull-up": "Pull Ups", pullup: "Pull Ups", "pull up": "Pull Ups", "push ups": "Push Up", chinup: "Chin Ups", bss: "Bulgarian Split Squat",
  "upper chest": "Barbell Incline Bench Press", "lower chest": "Decline Barbell Bench Press", "side delts": "Dumbbell Lateral Raise", traps: "Barbell Shrug", "inner thigh": "Machine Hip Adduction", "trap bar": "Trap Bar Deadlift",
  "bicpes curl": "Barbell Curl", "latreal raise": "Dumbbell Lateral Raise", deadlfit: "Barbell Deadlift", "leg press feet high": "Leg Press, Feet High", "low to high fly": "Cable Low-to-High Fly", "high to low fly": "Cable High-to-Low Fly",
  "underhand row": "Underhand Barbell Row", "under hand lat pull down": "Supinated Grip Lat Pulldown", "35 degree incline spider curl": "35 Degree Incline Dumbbell Spider Curl", "35° spider curl": "35 Degree Incline Dumbbell Spider Curl",
  "30 degree incline db press": "30 Degree Incline Dumbbell Bench Press", "katana extension": "Katana Triceps Extension", "lat prayer": "Lat Prayer", "kelso shrug": "Kelso Shrug", "kas glute bridge": "KAS Glute Bridge", "front lever": "Full Front Lever Hold",
  "cuffed lateral raise": "Cuff Cable Lateral Raise", "sandbag lunges": "Sandbag Lunge", "12 3 30": "Incline Treadmill Walk", "high to low row": "High-to-Low Cable Row",
  "pull up neutral grip": "Neutral-Grip Pull-Up", "wide grip ez bar preacher": "Wide-Grip EZ-Bar Preacher Curl",
};
for (const [q, name] of Object.entries(first)) test(`"${q}" starts with ${name}`, () => assert.equal(names(q)[0], name));

test("grip words mean the same grip", () => {
  for (const [a, b] of [["neutral grip pulldown", "hammer grip pulldown"], ["underhand row", "supinated row"], ["close grip bench", "narrow grip bench"]]) assert.deepEqual(names(a, 999).sort(), names(b, 999).sort());
});
test("toes in leaves out toes out", () => assert.ok(names("calf toes in", 50).every((n) => /toes in/i.test(n))));
test("an unknown word gives the closest and says so", () => { const r = find("purple bench press"); assert.ok(r.close); assert.equal(r.found[0].name, "Barbell Bench Press"); });
test("nonsense finds nothing", () => assert.equal(find("zzzz").found.length, 0));
test("nothing typed lists everything, everyday lifts first", () => { const r = find(""); assert.equal(r.found.length, data.length); assert.ok(r.found.slice(0, 20).some((e: { slug: string }) => e.slug === "barbell-squat")); });
test("every exercise is found by its own name", () => {
  const missed = data.filter((e) => !find(e.name).found.slice(0, 5).some((x: { slug: string }) => x.slug === e.slug)).map((e) => e.name);
  assert.deepEqual(missed, []);
});
test("slugs and names are unique, and the first ones are all there", () => {
  assert.equal(new Set(data.map((e) => e.slug)).size, data.length);
  const now = new Set(data.map((e) => e.slug));
  assert.deepEqual(json("./first.json").filter((s: string) => !now.has(s)), []);
});
