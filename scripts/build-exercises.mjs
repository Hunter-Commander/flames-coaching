// Builds src/data/exercises.json and src/data/exercise-steps.json.
//   node scripts/build-exercises.mjs <folder>
// The folder holds three open collections, saved under these names:
//   movekit.json   raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/data/exercises.json  (CC BY 4.0)
//   free.json      raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json       (Unlicense)
//   longhaul.json  raw.githubusercontent.com/longhaul-fitness/exercises/main/strength.json           (MIT)
// plus our own list in exercises/variations.mjs. Slugs already in the data never change:
// saved workouts point at them.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cues, families } from "./exercises/variations.mjs";
import { alsoCalled, trending } from "./exercises/trending.mjs";

const dir = process.argv[2], root = new URL("..", import.meta.url).pathname;
const read = (f) => JSON.parse(readFileSync(f, "utf8"));
const before = read(join(root, "src/data/exercises.json"));
// The first 711, all from MoveKit. They stay even where two of them mean the same.
const kept = new Set(read(join(root, "scripts/exercises/first.json")));

// --- One key for one movement, however a source words it ---------------------------------
const same = [
  [/high[- ]to[- ]low/g, "hightolow"], [/low[- ]to[- ]high/g, "lowtohigh"], [/knees[- ]to[- ]elbows/g, "kneestoelbows"],
  [/[’']/g, ""], [/[^a-z0-9.]+/g, " "], [/\.(?!\d)/g, " "],
  [/\b(one|1|single) (arm|handed|hand|armed)\b/g, "singlearm"], [/\b(one|1|single) (leg|legged)\b/g, "singleleg"],
  [/\b(ez|e z) (curl )?bar\b/g, "ezbar"], [/\bt bar\b/g, "tbar"], [/\bv bar\b/g, "vbar"], [/\btrap bar|hex bar\b/g, "trapbar"],
  [/\bpull ?ups?\b/g, "pullup"], [/\bpush ?ups?\b/g, "pushup"], [/\bchin ?ups?\b/g, "chinup"], [/\bsit ?ups?\b/g, "situp"], [/\bstep ?ups?\b/g, "stepup"],
  [/\b(pull|push) ?downs?\b/g, "$1down"], [/\bskull ?crushers?\b/g, "skullcrusher"], [/\bfly(e?s)?\b|\bflies\b/g, "fly"],
  [/\b(palms? (facing )?in|neutral|hammer grip)\b/g, "neutral"], [/\b(reverse|underhand|supinated|palms up) grip\b|\bunderhand\b|\bpalms up\b/g, "underhand"], [/\b(pronated|overhand)( grip)?\b|\bpalms down\b/g, "overhand"],
  [/\b(shoulder|military|overhead) (military )?press\b/g, "overheadpress"], [/\bhyperextensions?\b/g, "back extension"],
  [/\b(leverage|lever|machine)\b/g, "machine"], [/\btriceps?\b/g, "triceps"], [/\bbiceps?\b/g, " "], [/\bfarmers? (walks?|carry|carries)\b/g, "farmercarry"],
  [/\bbodyweight\b|\bfreehand\b/g, " "], [/\balternat(e|ing)\b/g, "alternating"], [/\bstiff leg(ged|s)?\b/g, "stiffleg"], [/\brear (delt|lateral)s?\b/g, "reardelt"], [/\breverse fly\b/g, "reardelt fly"],
  [/\bside laterals?( raises?)?\b/g, "lateral raise"], [/\bcrossovers?\b|\bcross over\b/g, "fly"], [/\btriceps (pushdown|skullcrusher)\b/g, "$1"], [/\blying triceps (press|extension)\b/g, "skullcrusher"],
  [/\b(butt lift bridge|hip bridge)\b/g, "glute bridge"], [/\bhandstand pushup\b/g, "handstand pushup"], [/\bsmith (machine )?/g, "smith "], [/\bb stance\b|\bkickstand\b|\bstaggered stance\b/g, "staggered"],
  [/\bromanian deadlift\b|\brdl\b/g, "rdl"], [/\bmedium grip\b|\bgrip\b|\bstance\b|\battachment\b|\bversion\b|\bstandard\b|\bflat\b/g, " "],
];
const plain = (t) => t.replace(/(ch|sh|ss|x)es$/, "$1").replace(/([^s])s$/, "$1");
const skip = new Set("the a an with on of and to in from your using at for off feet".split(" "));
const gear = { Dumbbell: "dumbbell", Barbell: "barbell", "Cable Machine": "cable", Kettlebell: "kettlebell", Band: "band" };
const key = (name, equipment = []) => {
  let s = ` ${name.toLowerCase().normalize("NFKD")} `;
  for (const [a, b] of same) s = s.replace(a, b);
  const t = new Set(s.split(" ").filter((w) => w && !skip.has(w)).map(plain));
  for (const e of equipment) if (gear[e] && !(e === "Barbell" && (t.has("ezbar") || t.has("trapbar") || t.has("tbar"))) && !t.has("smith")) t.add(gear[e]);
  return [...t].sort().join(" ");
};
const slugify = (s) => s.toLowerCase().normalize("NFKD").replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const out = new Map(), steps = {}, byKey = new Map(), byName = new Map(), merged = [];
// Worded too differently for the key, but the same movement: [new name, the one we have].
const joins = new Map(Object.entries({
  "Barbell Calf Raise": "Standing Barbell Calf Raise", "Barbell Overhead Tricep Extension": "Standing Overhead Barbell Triceps Extension", "Barbell Reverse Triceps Bench Press": "Reverse-Grip Barbell Bench Press",
  "Standing Biceps Cable Curl": "Cable Bar Curl", "Cable Face Pull": "Cable Bar Face Pull", "Cable Triceps Pushdown": "Cable Bar Pushdown", "Reverse Cable Curl": "Cable Bar Reverse Grip Curl", "Incline Cable Chest Press": "Cable Incline Bench Press", "Cable Single-Arm Standing Chest Fly": "Single-Arm Cable Fly",
  "Calf Raise, Leg Press Machine": "Leg Press Calf Raise", "Close-Grip Standing Barbell Curl": "Close-Grip Barbell Curl", "Close-Grip Dumbbell Bench Press": "Close-Grip Dumbbell Press", "Close-Grip EZ-Bar Bench Press": "Close-Grip EZ-Bar Press", "Fat-Grip Deadlift": "Deadlift, Fat Bar",
  "Machine Decline Bench Press": "Decline Machine Chest Press", "Machine Incline Bench Press": "Incline Machine Chest Press", "Machine Bench Press": "Machine Chest Press", "Front Two-Dumbbell Raise": "Dumbbell Front Raise", "Two-Arm Dumbbell Preacher Curl": "Dumbbell Preacher Curl",
  "Seated Dumbbell Press": "Dumbbell Seated Overhead Press", "Machine Standing Glute Kickback": "Glute Kickback Machine", "Standing Machine Glute Kickback, Single-Leg": "Glute Kickback Machine", "Two-Arm Kettlebell Row": "Kettlebell Row", "Leg Extensions": "Machine Leg Extension", "Leg Press": "Machine Leg Press",
  "Machine Calf Raise": "Standing Calf Raise (Machine)", "Standing Calf Raises": "Standing Calf Raise (Machine)", "Seated Cable Rows": "Machine Seated Cable Row", "Single-Arm Hang, Bar": "One Handed Hang", "Single-Arm Dead Hang": "One Handed Hang", "Standing Dumbbell Reverse Curl": "Reverse-Grip Dumbbell Curl", "Reverse-Grip Dumbbell Curl": "Standing Dumbbell Reverse Curl",
  "Standing Single-Arm Cable Curl": "Single-Arm Cable Curl", "Single-Arm Cable Curl": "Standing Single-Arm Cable Curl", "Snatch-Grip Behind-the-Neck Press": "Standing Snatch Grip Behind the Neck Press", "Wide-Grip Standing Barbell Curl": "Wide-Grip Barbell Curl", "Seated Calf Raise Machine": "Machine Seated Calf Raise", 
}));
// A source lists these as other names of something that is really a different movement.
const apart = new Set(["Dumbbell Romanian Deadlift", "Hang Clean - Below the Knees", "Butterfly"]);
const claim = (e, names) => names.forEach((n) => { const k = key(n, e.equipment); if (!byKey.has(k)) byKey.set(k, e); });
function add(e, how, source) {
  const twin = byName.get(e.name.toLowerCase()) ?? (apart.has(e.name) ? undefined : byName.get(joins.get(e.name)?.toLowerCase()) ?? byKey.get(key(e.name, e.equipment)) ?? e.aliases.map((a) => byKey.get(key(a, e.equipment))).find(Boolean));
  if (twin && !(source === "movekit" && kept.has(e.slug))) {
    for (const n of [e.name, ...e.aliases]) if (![twin.name, ...twin.aliases].some((x) => x.toLowerCase() === n.toLowerCase())) twin.aliases.push(n);
    merged.push(`${source}: ${e.name} -> ${twin.name}`);
    return;
  }
  let slug = e.slug, n = 2;
  while (out.has(slug)) slug = `${e.slug}-${n++}`;
  e.slug = slug;
  out.set(slug, e);
  byName.set(e.name.toLowerCase(), e);
  const lines = (how ?? []).map((t) => t.trim().replace(/\s*[—–]\s*/g, ", ").replace(/^lay /i, "Lie ")).filter((t) => t && !/^repeat (for|this for) the (recommended|desired|prescribed)/i.test(t));
  if (lines.length) steps[slug] = lines;
  claim(e, [e.name, ...e.aliases]);
}

// --- MoveKit: the base, with its own names ------------------------------------------------
// Assessments and research drills are not training, so new ones stay out.
const assessment = /\bTest\b|CKCUEST|Range of Motion|rotation range|rein simulation|measured|adapted|Endurance|Light-Load Horizontal|Front Rack Position/i;
const named = { "Gluteus Medius Plank (Star Plank)": "Star Plank", "Straight Leg Raise (SLR)": "Straight Leg Raise", "Crisp Low-Impact A-Skips": "A-Skips" };
for (const e of read(join(dir, "movekit.json")).sort((a, b) => kept.has(b.slug) - kept.has(a.slug))) {
  if (!kept.has(e.slug) && assessment.test(e.name)) continue;
  add({
    slug: e.slug, name: kept.has(e.slug) ? e.name : named[e.name] ?? e.name.replace(/, bar on the upper back$| \(chin above the bar\)$| \(retraction \+ external rotation\)$/, ""),
    aliases: [...(e.aliases ?? [])], primaryMuscles: e.primaryMuscles, secondaryMuscles: e.secondaryMuscles ?? [],
    equipment: e.equipment, difficulty: e.difficulty, mechanic: e.mechanic, isUnilateral: !!e.isUnilateral,
  }, e.instructions, "movekit");
}

// --- The public domain set ----------------------------------------------------------------
const muscle = {
  abdominals: "Core", abductors: "Glutes", adductors: "Adductors", biceps: "Biceps", calves: "Calves", chest: "Chest", forearms: "Forearms", glutes: "Glutes", hamstrings: "Hamstrings",
  lats: "Back", "lower back": "Lower Back", "middle back": "Back", neck: "Neck", quadriceps: "Quadriceps", shoulders: "Shoulders", traps: "Trapezius", triceps: "Triceps",
};
const uniq = (a) => [...new Set(a.filter(Boolean))];
const tool = { barbell: "Barbell", dumbbell: "Dumbbell", cable: "Cable Machine", machine: "Machine", kettlebells: "Kettlebell", bands: "Band", "medicine ball": "Medicine Ball", "exercise ball": "Stability Ball", "foam roll": "Foam Roller", "e-z curl bar": "Barbell" };
const clues = [[/smith|leverage|sled (?!drag|row|over|rev)/i, "Machine"], [/SMR|foam/i, "Foam Roller"], [/band/i, "Band"], [/sled|drag|prowler/i, "Sled"], [/\bring/i, "Rings"], [/rope climb/i, "Climbing Rope"], [/suspend|strap/i, "Suspension Straps"], [/chin|pull-?up|hang(ing)?\b|muscle up/i, "Pull-up Bar"], [/parallel bars|dips - chest/i, "Dip Bars"], [/plate|svend/i, "Weight Plate"], [/box|depth jump|step-?up/i, "Box"], [/bench|incline|decline|preacher/i, "Bench"], [/medicine/i, "Medicine Ball"], [/balance board|bosu/i, "Balance Board"], [/ab roller/i, "Ab Wheel"], [/tire|stone|sandbag|keg|log lift|yoke|rickshaw|axle|circus|conan|car dead|power stairs|sledge|crucifix/i, "Strongman Gear"], [/chair/i, "Chair"]];
const tidy = (n) => {
  if (n === "Butterfly") return "Pec Deck Butterfly";
  n = n.replace(/^(.*?)\s*-\s*SMR$/, "Foam Roll $1").replace(/^(.*?)-SMR$/, "Foam Roll $1").replace(/^(.*) - With Bands$/, "Band $1").replace(/ - Medium Grip$/, "");
  return n.replace(/\bOne[- ]Arm\b/gi, "Single-Arm").replace(/\bOne[- ]Leg(ged)?\b/gi, "Single-Leg").replace(/\bFlyes?\b/g, "Fly").replace(/\bLeverage\b/g, "Lever").replace(/\bPushups\b/g, "Push-Ups").replace(/\bPulldowns\b/g, "Pulldown");
};
const aside = /^(Shoulder Circles|Looking At Ceiling|Otis-Up|Spell Caster|Dynamic (Back|Chest) Stretch)$/;
for (const e of read(join(dir, "free.json"))) {
  if (aside.test(e.name)) continue;
  const equipment = uniq([tool[e.equipment], ...(e.equipment && !["other", "body only", "machine"].includes(e.equipment) ? [] : clues.filter(([r]) => r.test(e.name)).map(([, t]) => t)), /\b(bench|incline|decline|preacher)\b/i.test(e.name) && !/push-?up/i.test(e.name) && "Bench"]);
  let name = tidy(e.name);
  const g = gear[tool[e.equipment]];
  const lift = ["olympic weightlifting", "powerlifting", "strongman"].includes(e.category);
  if (g && !lift && !new RegExp(`${g}|ez.?bar|t-?bar|pulley|pulldown|landmine|linear jammer|smith|rope|\\bbar\\b|\\bDB\\b`, "i").test(name)) name = `${g[0].toUpperCase()}${g.slice(1)} ${name}`;
  add({
    slug: slugify(name), name, aliases: name === e.name ? [] : [e.name], primaryMuscles: uniq(e.primaryMuscles.map((m) => muscle[m])), secondaryMuscles: uniq(e.secondaryMuscles.map((m) => muscle[m])),
    equipment: equipment.length ? equipment : ["Bodyweight"], difficulty: e.level === "expert" ? "advanced" : e.level, mechanic: e.mechanic ?? "compound",
    isUnilateral: /single-(arm|leg)|one (arm|leg|handed)/i.test(name), ...(e.category === "stretching" && { kind: "stretch" }), ...(e.category === "cardio" && { kind: "cardio" }),
  }, e.instructions.map((s) => s.trim()).filter((s) => s.length > 8 && !/^(tip|note|variations?|caution)\b/i.test(s)), "free");
}

// --- Longhaul, MIT ------------------------------------------------------------------------
const lm = [[/lat$|back - mid|rhomboid|^back/, "Back"], [/lower back|spin/, "Lower Back"], [/pec|chest/, "Chest"], [/shoulder|delt|rotator/, "Shoulders"], [/bicep|brachialis/, "Biceps"], [/tricep/, "Triceps"], [/forearm/, "Forearms"], [/trap/, "Trapezius"], [/quad/, "Quadriceps"], [/hamstring/, "Hamstrings"], [/glute|hip abd|abductor/, "Glutes"], [/adductor|groin/, "Adductors"], [/calf/, "Calves"], [/tibialis|shin/, "Tibialis"], [/neck/, "Neck"], [/core|ab|oblique|hip flexor/, "Core"]];
const toM = (a) => uniq(a.map((x) => lm.find(([r]) => r.test(x))?.[1]));
const le = [[/smith|machine/i, "Machine"], [/double kettlebell|kettlebell/i, "Kettlebell"], [/dumbbell/i, "Dumbbell"], [/landmine/i, "Landmine"], [/t-bar|barbell|trap bar|fat bar|snatch|power clean/i, "Barbell"], [/cable|lat pulldown|seated row/i, "Cable Machine"], [/band/i, "Band"], [/stability ball/i, "Stability Ball"], [/medicine ball/i, "Medicine Ball"], [/\brings?\b/i, "Rings"], [/bosu/i, "Balance Board"], [/plate/i, "Weight Plate"], [/rope wave/i, "Battle Ropes"], [/ab wheel/i, "Ab Wheel"], [/hang|pull-up/i, "Pull-up Bar"], [/inverted row/i, "Pull-up Bar"], [/gripper/i, "Gripper"], [/bench press|incline bench/i, "Bench"]];
for (const e of read(join(dir, "longhaul.json"))) {
  let [name, how] = e.name.split(/\s+[–-]\s+/);
  name = name.replace(/\bOne-Handed\b/g, "Single-Arm").replace(/\bOne-Legged\b/g, "Single-Leg");
  if (how) name = /^(Barbell|Dumbbell|Kettlebell|Double Kettlebell|Cable|Band|Machine|Landmine|Bodyweight|Ring|Trap Bar|BOSU|Plate|Stability Ball|Medicine Ball)$/.test(how) ? `${how} ${name}` : `${name}, ${how}`;
  const equipment = uniq(le.filter(([r]) => r.test(e.name)).map(([, t]) => t)), main = toM(e.primaryMuscles);
  if (!main.length) continue;
  add({
    slug: slugify(name), name, aliases: [], primaryMuscles: main.slice(0, 3), secondaryMuscles: toM(e.secondaryMuscles).filter((m) => !main.slice(0, 3).includes(m)),
    equipment: equipment.length ? equipment : ["Bodyweight"], difficulty: "intermediate", mechanic: "compound", isUnilateral: /single-/i.test(name),
  }, e.steps.map((s) => s.trim()), "longhaul");
}

// --- Our own grips, angles and foot positions ---------------------------------------------
// The shared steps would describe these wrongly, so they go without.
const own = /\b(Pin|21s|Spoto|Larsen|Guillotine|6-Way|Jump|Jumping|March|Jack|Up-Down|Hold\b|Carry|Swing|ATG|Clock|Crossover Step|Step-Down|Anderson|PJR|Tate|Korean|Russian|Around-the-World|Headbanger|Kipping|Negative|Isometric|Hindu|Dive Bomber|T Push|Walk|Walkout|Wall|Spanish|Horse|Nordic|Razor|Viking|Dumbbell (Scott|W|Y)|Y Raise|Butterfly|Iliac|Radial|Ulnar|Pronation|Supination|Finger|Squatting|Cheat|Waiter|Crush|Bear|Side Plank|Reverse Plank|Rotation|Circles|Dragon|Knees-to|Tuck|Clapping|Planche|Superman|Lateral (Lunge|Step)|Curtsy|Overhead Lunge|Lunge to|Drop Lunge|Feet-Up|Skater|Pistol|Poliquin|Peterson|JM|Upward|Hip Dip|Seated Dip|Step-Up|Sissy|Bridge Floor|Belt|Frog|Kneeling Hip)\b/i;
for (const f of families) for (const name of f.v) {
  const equipment = uniq([...f.equipment, /\bband(ed)?\b/i.test(name) && "Band", /\bring\b/i.test(name) && "Rings", /weighted/i.test(name) && !/back|sit-up|crunch|hanging/i.test(name) && "Weight Plate", /stability ball/i.test(name) && "Stability Ball", /\b(box|block)\b/i.test(name) && "Box", /rope pull-up|table/i.test(name) && "", /swiss bar|trap bar|ez-bar/i.test(name) && f.equipment.includes("Dumbbell") && "Barbell"]).filter((e, _, a) => !(e === "Bodyweight" && a.length > 1 && !a.every((x) => ["Bodyweight", "Bench", "Box"].includes(x))));
  add({
    slug: slugify(name), name, aliases: [], primaryMuscles: f.muscles, secondaryMuscles: f.secondary, equipment: /ez-bar/i.test(name) ? equipment.filter((e) => e !== "Dumbbell") : equipment,
    difficulty: f.level, mechanic: f.secondary.length > 1 ? "compound" : "isolation", isUnilateral: /single-(arm|leg)|contralateral|ipsilateral/i.test(name),
  }, own.test(name) ? [] : [...cues.filter(([r]) => r.test(name)).map(([, c]) => c), ...f.steps], "ours");
}

for (const [name, primaryMuscles, secondaryMuscles, equipment, how, aliases = [], difficulty = "beginner"] of trending) add({
  slug: slugify(name), name, aliases: [...aliases], primaryMuscles, secondaryMuscles, equipment, difficulty,
  mechanic: secondaryMuscles.length > 1 ? "compound" : "isolation", isUnilateral: /single-arm|side-lying|egyptian|cuffed/i.test(name),
}, how, "trending");
for (const [name, aliases] of Object.entries(alsoCalled)) {
  const e = byName.get(name.toLowerCase());
  if (!e) throw new Error(`No exercise called ${name}`);
  e.aliases.push(...aliases.filter((a) => !e.aliases.includes(a)));
}

const lost = before.map((e) => e.slug).filter((s) => !out.has(s));
if (lost.length) throw new Error(`These slugs are in saved workouts and must stay: ${lost}`);
const list = [...out.values()].sort((a, b) => a.name.localeCompare(b.name));
writeFileSync(join(root, "src/data/exercises.json"), `[\n${list.map((e) => JSON.stringify(e)).join(",\n")}\n]\n`);
writeFileSync(join(root, "src/data/exercise-steps.json"), `{\n${Object.keys(steps).sort().map((k) => `${JSON.stringify(k)}:${JSON.stringify(steps[k])}`).join(",\n")}\n}\n`);
if (process.argv[3]) writeFileSync(process.argv[3], merged.join("\n"));
console.log(`${list.length} exercises, ${Object.keys(steps).length} with steps, ${merged.length} duplicates joined`);
