/** Finds exercises the way people in a gym name them: short forms, slang, grips, angles and typos. */
export type Entry = {
  poster?: string;
  slug: string; name: string; aliases: string[]; muscles: string[]; secondary: string[]; equipment: string[];
  hands: string[]; angle: string[]; kind?: string;
};

// --- Hand and body positions, read from the name ------------------------------------------
type Rule = readonly [label: string, test: RegExp];
const handRules: Rule[] = [
  ["Wide grip", /\bwide[- ]grip|wide push|push-?ups? wide|wide (chest|pike)/i], ["Close grip", /\b(close|narrow)[- ]grip|diamond|narrow pulldown|close triceps/i], ["Shoulder-width grip", /shoulder[- ]width|medium grip/i],
  ["Neutral grip", /neutral|hammer (curl|grip|spider|preacher|concentration)|palms[- ](facing )?in\b|v[- ]bar|hex press|swiss bar|cross-body hammer|hammer$/i],
  ["Underhand grip", /underhand|supinat|reverse[- ]grip|chin[- ]?ups?\b|palms[- ]up|yates row/i], ["Overhand grip", /overhand|pronat|palms[- ]down|reverse (barbell |cable |plate |biceps |wrist )?curl|pendlay/i],
  ["Mixed grip", /mixed[- ]grip/i], ["Snatch grip", /snatch[- ]grip/i], ["Rope", /\brope\b(?! climb| wave)/i], ["EZ bar", /\be-?z[- ](curl )?bar/i], ["One arm", /\b(one|single)[- ]?(arm|handed)|\bunilateral/i], ["Alternating", /\balternat/i],
];
const angleRules: Rule[] = [
  ["Incline", /\bincline/i], ["Decline", /\bdecline/i], ["High to low", /high[- ]to[- ]low/i], ["Low to high", /low[- ]to[- ]high/i], ["Mid height", /mid-height/i], ["Overhead", /overhead/i],
  ["Seated", /\bseated/i], ["Standing", /\bstanding/i], ["Kneeling", /kneeling/i], ["Lying", /\b(lying|supine|prone|floor)\b/i], ["Bent over", /bent[- ]over/i], ["Chest supported", /chest[- ]supported|seal row|spider/i],
  ["Feet wide", /wide[- ]stance|feet wide|sumo|high and wide/i], ["Feet narrow", /narrow[- ]stance|feet narrow|close-stance|low and narrow/i], ["Feet high", /feet high|foot high/i], ["Feet low", /feet low|foot low/i],
  ["Toes in", /toes in\b/i], ["Toes out", /toes out/i], ["Heels up", /heels?[- ]elevated|cyclist/i], ["Deficit", /deficit/i], ["Split stance", /split|staggered|b-stance|kickstand|lunge/i], ["One leg", /\b(one|single)[- ]?leg/i],
];
const read = (rules: Rule[], text: string) => rules.filter(([, r]) => r.test(text)).map(([label]) => label);
export const handsOf = (name: string) => read(handRules, name);
export const angleOf = (name: string) => read(angleRules, name);
export const allHands = handRules.map(([l]) => l), allAngles = angleRules.map(([l]) => l);

// --- Words --------------------------------------------------------------------------------
const joined: [RegExp, string][] = [
  [/[’']/g, ""], [/[^a-z0-9.]+/g, " "], [/\.(?!\d)/g, " "],
  [/°|\bdeg(rees?)?\b/g, " degree "], [/(\d)(?=degree)/g, "$1 "], [/\b(under|over) hand(ed)?\b/g, "$1hand"],
  [/\bhigh to low\b/g, "hightolow"], [/\blow to high\b/g, "lowtohigh"], [/\btoes? (in|out)\b/g, "toe$1"],
  [/\b(pull|push|chin|sit|step|get|muscle|v|tuck) ?ups?\b/g, "$1up"], [/\b(pull|push|press) ?downs?\b/g, "$1down"], [/\bdead ?lifts?\b/g, "deadlift"], [/\bskull ?crushers?\b/g, "skullcrusher"],
  [/\be ?z (curl )?bar\b/g, "ezbar"], [/\b(t|v) ?bar\b/g, "$1bar"], [/\bhex bar\b/g, "trap bar"], [/\bbench ?press\b/g, "bench press"], [/\bface ?pulls?\b/g, "face pull"], [/\bkick ?backs?\b/g, "kickback"],
  [/\bflyes\b|\bflies\b|\bflys\b|\bflye\b/g, "fly"], [/\bcalves\b/g, "calf"], [/\b(one|1|single) ?(arm|handed|hand)(ed)?\b|\bunilateral\b/g, "single arm"], [/\b(one|1|single) ?leg(ged)?\b/g, "single leg"],
];
const stem = (w: string) => (w.length > 4 ? w.replace(/(ch|sh|ss|x)es$/, "$1") : w).replace(/^(.+[^s])s$/, "$1");
export const words = (text: string) => {
  let s = text.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  for (const [a, b] of joined) s = s.replace(a, b);
  return s.split(" ").filter(Boolean).map(stem);
};

/** Another way to satisfy a search term: words in the name, or a muscle, tool or position. Lower weight, later in the list. */
type Way = { say?: string; muscle?: string; tool?: string; hands?: string; angle?: string; kind?: string; w?: number; of?: string };
const say = (...list: string[]): Way[] => list.map((s, i) => ({ say: words(s).join(" "), w: 1 - Math.min(i, 4) * 0.06 }));
/** The same, but only among exercises for this muscle. */
const part = (of: string, ...list: string[]): Way[] => say(...list).map((w) => ({ ...w, of }));
const m = (muscle: string, w = 0.9): Way => ({ muscle, w });

// Longest phrase first.
const meanings: Record<string, Way[]> = Object.fromEntries(Object.entries({
  // short forms
  db: say("dumbbell"), bb: say("barbell"), kb: say("kettlebell"), bw: [{ tool: "Bodyweight" }], dl: say("deadlift"), bp: say("bench press"), ohp: say("overhead press", "military press", "shoulder press"), rdl: say("romanian deadlift"), sldl: say("stiff leg deadlift", "stiff legged deadlift"),
  bss: say("bulgarian split squat"), cgbp: say("close grip bench press"), ghr: say("glute ham raise"), ghd: say("ghd", "glute ham", "back extension"), hspu: say("handstand pushup"), t2b: say("toe to bar"), ttb: say("toe to bar"), tgu: say("turkish getup"), rfess: say("bulgarian split squat"), "c j": say("clean and jerk"), sa: say("single arm"), sl: say("single leg"), ssb: say("safety bar"), bor: say("bent over row"), ng: [{ hands: "Neutral grip" }], dbs: say("dumbbell"), smr: say("foam roll"), ext: say("extension"), tri: [m("Triceps"), ...say("tricep")], bi: [m("Biceps")],
  // muscles and slang
  pec: [m("Chest"), ...say("pec")], chest: [m("Chest", 1.25), { say: "chest", w: 0.9 }], lat: [{ say: "lat" }, m("Back", 0.75)], back: [m("Back", 1.25), { say: "back", w: 0.9 }, m("Lower Back", 0.7)], delt: [{ say: "delt" }, m("Shoulders")], shoulder: [m("Shoulders", 1.25), { say: "shoulder", w: 0.9 }], trap: [m("Trapezius", 1.2), { say: "trap", w: 0.6 }], "trap bar": say("trap bar"), ab: [m("Core", 1.25), { say: "ab", w: 0.9 }], abdominal: [m("Core")], core: [m("Core")], "six pack": [m("Core")], stomach: [m("Core")],
  quad: [m("Quadriceps", 1.25), { say: "quad", w: 0.9 }], thigh: [m("Quadriceps"), m("Hamstrings", 0.8)], ham: [m("Hamstrings"), ...say("ham")], hamstring: [m("Hamstrings", 1.25), { say: "hamstring", w: 0.9 }], hammy: [m("Hamstrings")], glute: [m("Glutes", 1.25), { say: "glute", w: 0.9 }], butt: [m("Glutes")], booty: [m("Glutes")], bum: [m("Glutes")], hip: [...say("hip"), m("Glutes", 0.6)], calf: [m("Calves", 1.25), { say: "calf", w: 0.9 }], shin: [m("Tibialis")], forearm: [m("Forearms", 1.25), { say: "forearm", w: 0.9 }], grip: [...say("grip"), m("Forearms", 0.5)], bicep: [m("Biceps", 1.25), { say: "bicep", w: 0.9 }], tricep: [m("Triceps", 1.25), { say: "tricep", w: 0.9 }], neck: [m("Neck", 1.25), { say: "neck", w: 0.9 }],
  arm: [m("Biceps"), m("Triceps"), m("Forearms", 0.7), { say: "arm", w: 0.5 }], leg: [{ say: "leg" }, m("Quadriceps", 0.8), m("Hamstrings", 0.8), m("Glutes", 0.7), m("Calves", 0.65)], oblique: say("oblique", "side bend", "wood chop", "side plank", "russian twist", "side crunch", "twist"),
  "inner thigh": [...say("hip adduction", "adductor"), m("Adductors", 0.8)], groin: [...say("groin"), m("Adductors")], "outer thigh": say("hip abduction", "abduct", "lateral walk"), "lower back": [m("Lower Back"), ...say("back extension", "good morning")], "upper back": say("upper back", "face pull", "wide grip row", "rear delt row", "chest supported row", "shrug"), "mid back": [...say("row"), m("Back", 0.6)], "hip flexor": say("hip flexor", "leg raise", "knee raise"), "rotator cuff": say("external rotation", "internal rotation", "cuban", "face pull"), serratus: say("pushup plus", "scapular", "serratus"), brachialis: part("Biceps", "hammer curl", "reverse curl", "reverse grip curl", "zottman"), soleus: say("seated calf", "soleus", "bent knee"), rhomboid: say("rhomboid", "seated cable row", "face pull", "row"),
  // one part of a muscle
  "upper chest": part("Chest", "incline bench press", "incline fly", "low to high", "incline", "reverse grip bench press"), "lower chest": part("Chest", "decline bench press", "decline", "high to low", "chest dip", "dip"), "inner chest": part("Chest", "cable fly", "hex press", "pec fly", "close grip pushup", "svend"), "outer chest": part("Chest", "dumbbell fly", "wide grip bench press", "fly"), "upper pec": part("Chest", "incline", "low to high"), "lower pec": part("Chest", "decline", "high to low", "dip"),
  "side delt": part("Shoulders", "lateral raise", "upright row", "side lateral"), "lateral delt": part("Shoulders", "lateral raise", "upright row"), "middle delt": part("Shoulders", "lateral raise", "upright row"), "side shoulder": part("Shoulders", "lateral raise", "upright row"), "rear delt": say("rear delt", "reverse pec deck", "face pull", "reverse fly", "rear lateral"), "back shoulder": part("Shoulders", "rear delt", "reverse pec deck", "face pull"), "front delt": part("Shoulders", "front raise", "overhead press", "arnold press"), "front shoulder": part("Shoulders", "front raise", "overhead press"),
  "long head": say("overhead tricep extension", "incline curl", "overhead tricep", "bayesian", "skullcrusher"), "tricep long head": part("Triceps", "overhead tricep extension", "overhead tricep", "skullcrusher"), "long head tricep": part("Triceps", "overhead tricep extension", "overhead tricep", "skullcrusher"), "bicep long head": part("Biceps", "incline dumbbell curl", "bayesian", "drag curl", "close grip curl"), "long head bicep": part("Biceps", "incline dumbbell curl", "bayesian", "drag curl", "close grip curl"), "short head": part("Biceps", "preacher curl", "spider curl", "concentration curl", "wide grip curl"), "bicep short head": part("Biceps", "preacher curl", "spider curl", "concentration curl", "wide grip curl"), "bicep peak": part("Biceps", "concentration curl", "preacher curl", "incline curl"),
  "lower ab": part("Core", "leg raise", "reverse crunch", "knee raise", "toe to bar"), "upper ab": say("crunch", "situp"), "love handle": say("oblique", "side bend", "wood chop", "russian twist"), "v taper": say("lat pulldown", "pullup", "lateral raise"), "lower lat": part("Back", "close grip lat pulldown", "underhand lat pulldown", "straight arm", "row to hip", "iliac"), "upper glute": say("hip abduction", "glute kickback"), "lower trap": say("y raise", "face pull", "prone y"), "upper trap": say("shrug", "upright row"), teardrop: say("heel elevated", "leg extension", "cyclist"), "quad sweep": say("narrow stance", "leg extension", "hack squat"),
  // days and aims
  "push day": [m("Chest"), m("Shoulders", 0.8), m("Triceps", 0.75)], "pull day": [m("Back"), m("Biceps", 0.8)], "leg day": [m("Quadriceps"), m("Hamstrings", 0.9), m("Glutes", 0.85), m("Calves", 0.7)], "arm day": [m("Biceps"), m("Triceps")], stretch: [{ say: "stretch" }, { kind: "stretch" }], mobility: [{ say: "mobility" }, { kind: "stretch" }], cardio: [{ kind: "cardio" }, ...say("cardio", "interval", "running", "cycling", "rowing", "jump rope", "treadmill", "stair", "elliptical")], "warm up": [{ kind: "stretch" }, ...say("warmup", "circle", "swing", "dislocate")], hiit: say("burpee", "battle rope", "interval", "sprint", "jumping jack"),
  "no equipment": [{ tool: "Bodyweight" }], "at home": [{ tool: "Bodyweight" }, { tool: "Band", w: 0.7 }], home: [{ tool: "Bodyweight" }, { tool: "Band", w: 0.7 }], calisthenic: [{ tool: "Bodyweight" }, { tool: "Pull-up Bar" }, { tool: "Dip Bars" }, { tool: "Rings" }], trx: [{ tool: "Suspension Straps" }], "resistance band": [{ tool: "Band" }], "swiss ball": [{ tool: "Stability Ball" }], "exercise ball": [{ tool: "Stability Ball" }],
  // grips and positions
  "neutral grip": [{ hands: "Neutral grip" }, ...say("neutral grip", "hammer grip", "parallel grip")], "hammer grip": [{ hands: "Neutral grip" }, ...say("neutral grip", "hammer grip", "parallel grip")], "palm in": [{ hands: "Neutral grip" }], "palm facing": [{ hands: "Neutral grip" }], "parallel grip": [{ hands: "Neutral grip" }, ...say("neutral grip", "hammer grip", "parallel grip")], neutral: [{ hands: "Neutral grip" }],
  "reverse grip": [{ hands: "Underhand grip" }, ...say("underhand", "supinated", "reverse grip")], underhand: [{ hands: "Underhand grip" }, ...say("underhand", "supinated", "reverse grip")], "underhand grip": [{ hands: "Underhand grip" }, ...say("underhand", "supinated", "reverse grip")], supinated: [{ hands: "Underhand grip" }, ...say("underhand", "supinated", "reverse grip")], "supinated grip": [{ hands: "Underhand grip" }, ...say("underhand", "supinated", "reverse grip")], "palm up": [{ hands: "Underhand grip" }], overhand: [{ hands: "Overhand grip" }, ...say("overhand", "pronated")], "overhand grip": [{ hands: "Overhand grip" }, ...say("overhand", "pronated")], pronated: [{ hands: "Overhand grip" }, ...say("overhand", "pronated")], "pronated grip": [{ hands: "Overhand grip" }, ...say("overhand", "pronated")], "palm down": [{ hands: "Overhand grip" }],
  "wide grip": [{ hands: "Wide grip" }], "close grip": [{ hands: "Close grip" }, ...say("close grip", "narrow grip")], "narrow grip": [{ hands: "Close grip" }, ...say("close grip", "narrow grip")], narrow: [{ angle: "Feet narrow" }, { hands: "Close grip" }, ...say("narrow")], close: [{ hands: "Close grip" }, ...say("close")], "mixed grip": [{ hands: "Mixed grip" }], "over under": [{ hands: "Mixed grip" }], "medium grip": [{ hands: "Shoulder-width grip" }], ezbar: [{ hands: "EZ bar" }, ...say("ezbar")], "ez": [{ hands: "EZ bar" }], "curl bar": [{ hands: "EZ bar" }],
  "single arm": [{ hands: "One arm" }], "single leg": [{ angle: "One leg" }], "b stance": say("b stance", "staggered", "kickstand"), staggered: say("staggered", "b stance", "kickstand"), "bent over": [{ angle: "Bent over" }], supine: [{ angle: "Lying" }], lying: [{ angle: "Lying" }, ...say("lying")], floor: [...say("floor"), { angle: "Lying", w: 0.7 }], "wide stance": [{ angle: "Feet wide" }], "narrow stance": [{ angle: "Feet narrow" }], "close stance": [{ angle: "Feet narrow" }], "chest supported": [{ angle: "Chest supported" }],
  // other names
  "military press": say("military press", "overhead press", "shoulder press"), "overhead press": say("overhead press", "shoulder press", "military press"), "shoulder press": say("shoulder press", "overhead press", "military press"), "pec deck": say("pec deck", "pec fly"), "hip bridge": say("glute bridge"), hyperextension: say("hyperextension", "back extension"), "rope pushdown": say("rope pushdown", "pushdown rope", "rope tricep pushdown"), pressdown: say("pushdown"), "air squat": say("bodyweight squat"), "hex bar": say("trap bar"), plié: say("sumo squat"), "farmer walk": say("farmer carry", "farmer walk"), "side raise": say("lateral raise"), "side lateral": say("lateral raise"), "ab roller": say("ab wheel", "ab roller", "rollout"), "ab wheel": say("ab wheel", "ab roller", "rollout"), "nose breaker": say("skullcrusher"), "french press": say("skullcrusher", "overhead tricep extension"), "donkey kick": say("glute kickback", "quadruped"), "butterfly": say("pec fly", "butterfly", "pec deck"), "stairmaster": say("stair climber", "step mill"), jogging: say("jogging", "running"), bike: say("bike", "cycling", "bicycling"), skipping: say("jump rope", "skipping"), "press up": say("pushup"), pressup: say("pushup"), "pullover": say("pullover"), "hammer strength": say("hammer strength", "iso lateral", "lever"), smith: say("smith"), "leg lift": say("leg raise", "leg lift"), "bench": [{ say: "bench" }, { tool: "Bench", w: 0.5 }], "pulley": [...say("pulley"), { tool: "Cable Machine", w: 0.8 }], cable: [{ say: "cable" }, { tool: "Cable Machine", w: 0.92 }], machine: [{ say: "machine" }, { tool: "Machine", w: 0.95 }], dumbbell: [{ say: "dumbbell" }, { tool: "Dumbbell", w: 0.95 }], barbell: [{ say: "barbell" }, { tool: "Barbell", w: 0.95 }], kettlebell: [{ say: "kettlebell" }, { tool: "Kettlebell", w: 0.95 }], band: [{ say: "band" }, { tool: "Band", w: 0.95 }], bodyweight: [{ say: "bodyweight" }, { tool: "Bodyweight", w: 0.95 }],
} satisfies Record<string, Way[]>).map(([k, v]) => [words(k).join(" "), v]));
const filler = new Set("the a an for with on of and to in my some best exercise workout move good using do how".split(" "));

// What people usually mean by a bare word comes first.
const staples = new Set(("barbell-bench-press barbell-incline-bench-press dumbbell-bench-press dumbbell-incline-bench-press decline-barbell-bench-press machine-chest-press push-up cable-pec-fly dumbbell-chest-fly machine-pec-fly cable-high-to-low-fly cable-low-to-high-fly " +
  "pull-ups chin-ups parralel-bar-dips face-pull lat-pulldown wide-grip-lat-pulldown neutral-grip-lat-pulldown barbell-bent-over-row dumbbell-single-arm-row machine-seated-cable-row chest-supported-dumbbell-row landmine-t-bar-rows straight-arm-lat-pulldown barbell-deadlift sumo-deadlift trap-bar-deadlift barbell-romanian-deadlift dumbbell-romanian-deadlift back-extension " +
  "barbell-overhead-press dumbbell-seated-overhead-press arnold-press dumbbell-lateral-raise cable-low-single-arm-lateral-raise dumbbell-front-raise dumbbell-rear-delt-fly reverse-pec-deck barbell-shrug dumbbell-shrug " +
  "barbell-curl dumbbell-curl dumbbell-hammer-curl dumbbell-incline-curl ez-bar-preacher-curl dumbbell-concentration-curl cable-bar-curl bayesian-curl cable-rope-pushdown cable-bar-pushdown cable-rope-overhead-tricep-extension ez-bar-skullcrusher barbell-skullcrusher barbell-close-grip-bench-press dumbbell-seated-overhead-tricep-extension dumbbell-tricep-kickback barbell-wrist-curl " +
  "barbell-squat front-squat dumbbell-goblet-squat bodyweight-squat smith-machine-squat machine-hack-squat machine-leg-press machine-leg-extension seated-leg-curl lying-leg-curl bulgarian-split-squat dumbbell-bulgarian-split-squat lunge-walking dumbbell-walking-lunges barbell-hip-thrust glute-bridge cable-kickback machine-hip-abduction machine-hip-adduction standing-calf-raise-machine seated-calf-raise kettlebell-swing good-mornings barbell-good-morning nordic-hamstring-curl " +
  "crunches sit-up hanging-leg-raise kneeling-cable-crunch elbow-side-plank bodyweight-russian-twist dead-bug mountain-climber cable-wood-chopper front-plank burpee jump-rope treadmill-run").split(" "));

const first = new Set("barbell-bench-press barbell-incline-bench-press dumbbell-bench-press push-up pull-ups lat-pulldown barbell-bent-over-row machine-seated-cable-row barbell-deadlift barbell-romanian-deadlift barbell-overhead-press dumbbell-lateral-raise barbell-shrug barbell-curl dumbbell-curl dumbbell-hammer-curl cable-rope-pushdown barbell-squat machine-leg-press machine-leg-extension seated-leg-curl barbell-hip-thrust standing-calf-raise-machine crunches".split(" "));

/** With nothing typed: the everyday lifts, then the rest, then stretches. */
const rank = (e: Entry) => (first.has(e.slug) ? 0 : staples.has(e.slug) ? 1 : e.kind === "stretch" ? 3 : 2);

// --- The index ---------------------------------------------------------------------------
type Row<E> = { e: E; name: string[]; line: string; aliases: string[]; tags: Set<string>; base: number };
/** Edits between two words, counting a swap of neighbours as one. Gives up above `max`. */
function distance(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p: number[] = [], q = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const r = [i];
    for (let j = 1; j <= b.length; j++) {
      r[j] = Math.min(r[j - 1] + 1, q[j] + 1, q[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) r[j] = Math.min(r[j], p[j - 2] + 1);
    }
    [p, q] = [q, r];
  }
  return q[b.length];
}

export function createSearch<E extends Entry>(entries: E[]) {
  const vocabulary = new Set(Object.keys(meanings).flatMap((k) => k.split(" ")));
  // Two words typed as one: "legpress", "hipthrust".
  const glued = new Map<string, string>();
  const rows: Row<E>[] = entries.map((e) => {
    const name = words(e.name), aliases = e.aliases.map((a) => words(a).join(" "));
    [...name, ...aliases.flatMap((a) => a.split(" "))].forEach((w) => vocabulary.add(w));
    name.forEach((w, i) => { if (i && w.length > 2) glued.set(name[i - 1] + w, `${name[i - 1]} ${w}`); });
    return {
      e, name, line: ` ${name.join(" ")} `, aliases: aliases.map((a) => ` ${a} `),
      tags: new Set([...e.muscles.map((x) => `m:${x}`), ...e.secondary.map((x) => `s:${x}`), ...e.equipment.map((x) => `t:${x}`), ...e.hands.map((x) => `h:${x}`), ...e.angle.map((x) => `a:${x}`), ...(e.kind ? [`k:${e.kind}`] : [])]),
      base: (staples.has(e.slug) ? 3 : 0) + (first.has(e.slug) ? 1.5 : 0) + (e.poster ? 0.3 : 0) - name.length * 0.35 - (e.kind === "stretch" ? 4 : 0) - (first.has(e.slug) ? 0 : Math.max(0, e.muscles.length - 2) * 0.6),
    };
  });

  const fix = (w: string, last: boolean) => {
    if (w.length < 4 || /\d/.test(w) || vocabulary.has(w)) return w;
    if (last) for (const v of vocabulary) if (v.startsWith(w)) return w;
    if (glued.has(w)) return glued.get(w)!;
    const max = w.length > 7 ? 2 : 1;
    let best = w, least = max + 1;
    for (const v of [...vocabulary, ...(w.length > 7 ? glued.keys() : [])]) {
      if (v.length < 4) continue;
      const d = distance(w, v, max) + (v[0] === w[0] ? 0 : 0.5);
      if (d < least) { least = d; best = v; }
    }
    return glued.get(best) ?? best;
  };

  type Term = { ways: Way[]; text: string; open: boolean };
  const parse = (q: string): Term[] => {
    const raw = words(q), list = raw.flatMap((w, i) => fix(w, i === raw.length - 1).split(" ")), terms: Term[] = [];
      for (let i = 0; i < list.length;) {
      let n = Math.min(3, list.length - i);
      while (n > 1 && !meanings[list.slice(i, i + n).join(" ")]) n--;
      const text = list.slice(i, i + n).join(" "), known = Object.hasOwn(meanings, text) ? meanings[text] : undefined, open = i + n === list.length && (!known || text.length > 3);
      if (known || !filler.has(text) || list.length === 1) terms.push({ text, open, ways: known ? [...known, ...(known.some((w) => w.say === text) ? [] : [{ say: text, w: 0.97 }])] : [{ say: text }] });
      i += n;
    }
    return terms;
  };

  /** All words of `text` in `line`, the last one unfinished if the person is still typing. 1 side by side, less when apart. */
  const inLine = (line: string, text: string, open: boolean) => {
    if (line.includes(` ${text} `)) return 1;
    if (open && line.includes(` ${text}`)) return 0.9;
    const parts = text.split(" ");
    return parts.length > 1 && parts.every((p) => line.includes(` ${p} `)) ? 0.82 : 0;
  };
  const scoreTerm = (r: Row<E>, t: Term) => {
    let best = 0;
    for (const w of t.ways) {
      const k = w.w ?? 1;
      let s = 0;
      if (w.of && !r.tags.has(`m:${w.of}`)) continue;
      if (w.say) {
        const open = t.open && w.say === t.text;
        s = 10 * inLine(r.line, w.say, open);
        if (s < 7) for (const a of r.aliases) s = Math.max(s, 7.5 * inLine(a, w.say, open));
      } else if (w.muscle) s = r.tags.has(`m:${w.muscle}`) ? 8 : 0;
      else s = (w.tool && r.tags.has(`t:${w.tool}`)) || (w.hands && r.tags.has(`h:${w.hands}`)) || (w.angle && r.tags.has(`a:${w.angle}`)) || (w.kind && r.tags.has(`k:${w.kind}`)) ? 9 : 0;
      best = Math.max(best, s * k);
    }
    return best;
  };

  return function search(q: string, keep: (e: E) => boolean = () => true): { found: E[]; close: boolean } {
    const terms = parse(q), phrase = words(q).join(" "), pool = rows.filter((r) => keep(r.e));
    if (!terms.length) return { found: [...pool].sort((a, b) => rank(a.e) - rank(b.e)).map((r) => r.e), close: false };
    const scored = pool.map((r) => {
      const each = terms.map((t) => scoreTerm(r, t)), hit = each.filter(Boolean).length;
      let score = each.reduce((a, b) => a + b, 0) + r.base;
      if (r.line === ` ${phrase} `) score += 12;
      else if (r.aliases.includes(` ${phrase} `)) score += 7;
      else if (r.line.startsWith(` ${phrase} `)) score += 2.5;
      return { r, hit, score };
    });
    let need = terms.length, hits = scored.filter((x) => x.hit === need);
    const close = !hits.length && terms.length > 1;
    while (!hits.length && --need > 0) hits = scored.filter((x) => x.hit === need);
    return { found: hits.sort((a, b) => b.score - a.score || a.r.e.name.localeCompare(b.r.e.name)).map((x) => x.r.e), close };
  };
}

// --- The same movement, held or angled another way ----------------------------------------
const movements: [string, RegExp][] = [
  ["leg curl", /leg curl|hamstring curl|nordic/i], ["wrist curl", /wrist (curl|ext)/i], ["face pull", /face pull/i], ["rear delt fly", /rear[- ]delt (fly|raise)|reverse (fly|pec)|rear lateral/i], ["upright row", /upright row/i], ["lateral raise", /lateral raise|side lateral/i], ["front raise", /front (plate |dumbbell |barbell )?raise/i], ["calf raise", /calf (raise|press)/i], ["shrug", /shrug/i],
  ["pulldown", /straight[- ]arm.*pulldown|pullover/i], ["lat pulldown", /pulldown/i], ["pull-up", /pull-?\s?ups?\b|chin-?\s?ups?\b/i], ["pushdown", /push\s?downs?\b/i], ["triceps extension", /tri(ceps?)?.*(extension|press)|skull\s?crusher|overhead.*extension/i], ["kickback", /kickback/i], ["push-up", /push-?\s?ups?\b/i], ["leg press", /leg press|single-leg press/i], ["leg extension", /leg extension/i],
  ["shoulder press", /(overhead|shoulder|military|arnold|z|landmine|viking|neck) press/i], ["bench press", /bench press|chest press|floor press|hex press/i], ["fly", /\bfly\b|flyes|pec deck/i], ["dip", /\bdips?\b/i], ["row", /\brows?\b/i], ["preacher curl", /preacher/i], ["curl", /\bcurls?\b/i], ["split squat", /split squat|lunge/i], ["squat", /squat/i], ["romanian deadlift", /romanian|stiff[- ]leg|good morning|\brdl\b/i], ["deadlift", /deadlift|rack pull|block pull/i], ["hip thrust", /hip thrust|glute bridge/i], ["hip abduction", /abduction/i], ["back extension", /back extension|hyperext/i], ["leg raise", /(leg|knee) raise|toes-to-bar/i], ["crunch", /crunch|sit-?up/i], ["plank", /plank/i], ["wood chop", /chop|pallof/i], ["rollout", /rollout/i], ["step-up", /step-?\s?ups?/i], ["carry", /carry|walk$/i], ["hang", /\bhang\b/i],
];
export const movementOf = (name: string) => movements.find(([, r]) => r.test(name))?.[0];
