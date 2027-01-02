// What someone adds in the preview, kept in this browser only. It starts blank, with made-up data one button away.
import type { AlertGroup } from "@/lib/alerts";
import type { PlanSet } from "@/lib/plan-sets";
import { getProgram, itemsFor } from "@/lib/programs";
import { macrosFor, type Macros, type Target, type Meal, type MealItem } from "@/lib/food";
import { advise, type CheckIn } from "@/lib/check-in";
import type { Eating } from "@/lib/diet";
import type { Details } from "@/lib/intake";
import { getUsdaFood } from "@/lib/foods";
import { weekdayOf } from "@/lib/schedule";
import { addDays, weekStart } from "@/lib/stats";
import { templates } from "@/lib/templates";
export type Item = { id: string; slug: string; sets: number; reps: number; restSeconds: number; setList?: PlanSet[] | null; linked?: boolean };
export type Plan = { id: string; name: string; exercises: Item[]; coachId?: string | null; forClientId?: string | null; coachNote?: string | null; sourceId?: string | null; sentAt?: Date | null; days?: number[] | null; weeks?: number | null; startsOn?: string | null };
export type WSet = { id: string; slug: string; exercisePosition: number; position: number; weight: number; reps: number; restSeconds: number; done: boolean; linked?: boolean; kind: "work" | "warmup" | "drop" | "failure" };
export type Workout = { id: string; planId?: string; runId?: string; programWeek?: number; programDay?: number; name: string; startedAt: Date; finishedAt: Date | null; hidden?: boolean; sets: WSet[] };
export type SampleClient = { id: string; name: string; since: Date; shareFood: boolean; shareWeight: boolean; workouts: Workout[]; plans: Plan[]; weights: { id: string; day: string; weight: number }[]; food: { day: string; kcal: number; protein: number }[]; target: Target | null; details?: Details; eating?: Eating; checkIns?: CheckIn[] };
export type Social = { code: string; coaching: boolean; seenAt: Date; clientsSeenAt: Date; alertsSeenAt?: Date; alertReads?: string[]; mutedAlerts?: AlertGroup[]; coach: { id: string; name: string; since: Date; shareFood: boolean; shareWeight: boolean } | null; clients: SampleClient[]; likes: { workoutId: string; userId: string; createdAt: Date }[]; comments: { id: string; workoutId: string; userId: string; text: string; createdAt: Date }[] };
type State = { signedIn: boolean; intake?: { details: Details | null } | null; eating?: Eating; checkIns?: CheckIn[]; methods: { password: boolean; google: string | null }; user: { id: string; name: string; email: string; image?: string | null; unit: "kg" | "lb" }; plans: Plan[]; workouts: Workout[];
  run: { id: string; programId: string } | null; weights: { id: string; day: string; weight: number }[]; notes: Record<string, string>; units?: Record<string, "kg" | "lb">;
  social: Social; targets: Target | null; entries: FoodEntry[]; own: OwnFood[]; saved: { id: string; name: string; items: MealItem[] }[] };
export type FoodEntry = MealItem & { id: string; day: string; meal: Meal; createdAt: Date };
export type OwnFood = Macros & { id: string; name: string; serving: string; grams: number | null; barcode?: string | null };
export const uid = () => crypto.randomUUID();
export const planFrom = (t: (typeof templates)[number]): Plan => ({
  id: uid(), name: t.name, exercises: t.items.map(([slug, sets, reps, restSeconds]) => ({ id: uid(), slug, sets, reps, restSeconds })),
});
import everyday from "../../scripts/everyday-foods.json";
const named = (name: string) => Object.entries(everyday).find(([, n]) => n === name)![0];
const FOODS = {
  oats: named("Oats, dry"), milk: named("Whole milk"), banana: named("Banana"), chicken: named("Chicken breast, cooked"), rice: named("White rice, cooked"), oil: named("Olive oil"),
  salmon: named("Salmon, cooked"), potato: named("Potato, boiled"), broccoli: named("Broccoli, cooked"), yogurt: named("Greek yogurt, plain, nonfat"), almonds: named("Almonds"),
};
const COACH = process.env.PREVIEW_APP === "coach";
const KEY = `flames-preview-${process.env.PREVIEW_APP}-18`;

/** The same as a new account in the real app: nothing in it. */
const blank = (): State => ({
  signedIn: false, methods: { password: true, google: null }, user: { id: "me", name: "You", email: "you@example.com", unit: "kg" },
  plans: [], workouts: [], run: null, weights: [], notes: {}, targets: null, entries: [], own: [], saved: [],
  social: { code: "sample", coaching: false, seenAt: new Date(0), clientsSeenAt: new Date(0), coach: null, clients: [], likes: [], comments: [] },
});
function samples(): State {
  const plans = [planFrom(templates[0]), planFrom(templates[1])];
  const start = [[80, 60, 50, 35, 70], [20, 20, 22.5, 15, 10]];
  const workouts = Array.from({ length: 27 }, (_, n): Workout => {
    // About three sessions a week, taking turns between the two plans. The latest was yesterday.
    const ago = 1 + Math.round((26 - n) * 2.35) + 18, plan = plans[n % 2 === 0 ? 1 : 0], turn = Math.floor(n / 2);
    const startedAt = new Date(Date.now() - ago * 864e5); startedAt.setHours(18, 5 + n, 0, 0);
    return {
      id: uid(), planId: plan.id, name: plan.name, startedAt, finishedAt: new Date(startedAt.getTime() + (46 + (n * 7) % 13) * 60000),
      sets: plan.exercises.flatMap((e, exercisePosition) => Array.from({ length: e.sets }, (_, position) => ({
        id: uid(), slug: e.slug, exercisePosition, position, restSeconds: e.restSeconds, done: true, kind: "work" as const,
        weight: Math.round((start[n % 2 === 0 ? 1 : 0][exercisePosition] + (turn - (turn > 6 ? 1 : 0)) * (exercisePosition % 2 ? 1.25 : 2.5) * (n % 2 ? 1 : 0.4)) / 2.5) * 2.5,
        reps: e.reps - (position === e.sets - 1 && turn % 4 === 2 ? 1 : 0),
      }))),
    };
  });
  // Then a program: two full weeks and half of the third. The latest workout was yesterday.
  const program = getProgram("upper-lower")!, run = { id: uid(), programId: program.id };
  const load: Record<string, number> = {
    "barbell-bench-press": 72.5, "barbell-bent-over-row": 65, "dumbbell-incline-bench-press": 24, "lat-pulldown": 55, "dumbbell-lateral-raise": 10,
    "barbell-squat": 95, "barbell-romanian-deadlift": 80, "machine-leg-press": 140, "seated-leg-curl": 45, "barbell-overhead-press": 45,
    "dumbbell-bench-press": 28, "dumbbell-single-arm-row": 30, "dumbbell-curl": 14, "barbell-deadlift": 120, "front-squat": 70, "barbell-hip-thrust": 100, "lying-leg-curl": 40, "dumbbell-single-leg-calf-raise": 20,
  };
  [17, 16, 14, 12, 10, 9, 7, 5, 3, 1].forEach((ago, n) => {
    const programWeek = Math.floor(n / 4) + 1, programDay = (n % 4) + 1;
    const startedAt = new Date(Date.now() - ago * 864e5); startedAt.setHours(18, 10 + n, 0, 0);
    workouts.push({
      id: uid(), runId: run.id, programWeek, programDay, name: program.days[programDay - 1].name, startedAt, finishedAt: new Date(startedAt.getTime() + (58 + (n * 5) % 14) * 60000),
      sets: itemsFor(program, programWeek, programDay).flatMap((e, exercisePosition) => Array.from({ length: e.sets }, (_, position) => ({
        id: uid(), slug: e.slug, exercisePosition, position, restSeconds: e.restSeconds, done: true, kind: "work" as const,
        weight: (load[e.slug] ?? 0) + (load[e.slug] ? (programWeek - 1) * (load[e.slug] >= 40 ? 2.5 : 0) : 0), reps: e.reps,
      }))),
    });
  });
  const weights = Array.from({ length: 12 }, (_, i) => ({ id: uid(), day: new Date(Date.now() - (11 - i) * 6 * 864e5).toISOString().slice(0, 10), weight: [84.2, 84, 83.6, 83.7, 83.1, 82.9, 82.9, 82.4, 82.5, 82, 81.8, 81.6][i] }));
  // A week of eating. Today has breakfast and lunch so far.
  const day0 = new Date().toLocaleDateString("sv-SE");
  const eat = (day: string, meal: Meal, id: string, amount: number, unit: string, at: number): FoodEntry => {
    const food = getUsdaFood(`usda:${id}`)!;
    return { id: uid(), day, meal, foodKey: food.key, name: food.name, amount, unit, ...macrosFor(food, amount, unit)!, createdAt: new Date(Date.parse(day) + at * 6e4) };
  };
  const entries = [6, 5, 4, 3, 2, 1, 0].flatMap((ago) => {
    const d = addDays(day0, -ago), more = [0, 20, -15, 30, 5, -25, 10][ago];
    const list = [
      eat(d, "breakfast", FOODS.oats, 80, "g", 1), eat(d, "breakfast", FOODS.milk, 250, "g", 2), eat(d, "breakfast", FOODS.banana, 1, "medium", 3),
      eat(d, "lunch", FOODS.chicken, 180 + more, "g", 4), eat(d, "lunch", FOODS.rice, 220 + more, "g", 5), eat(d, "lunch", FOODS.oil, 1, "tbsp", 6),
    ];
    return ago ? [...list, eat(d, "dinner", FOODS.salmon, 170 + more, "g", 7), eat(d, "dinner", FOODS.potato, 300 + more * 2, "g", 8), eat(d, "dinner", FOODS.broccoli, 150, "g", 9), eat(d, "snacks", FOODS.yogurt, 200, "g", 10), eat(d, "snacks", FOODS.almonds, 30, "g", 11)] : list;
  });
  const own = [{ id: uid(), name: "Protein bar", serving: "1 bar", grams: 60, kcal: 210, protein: 20, carbs: 21, fat: 7 }];
  const saved = [{ id: uid(), name: "Oats and banana", items: entries.slice(0, 3).map(({ foodKey, name, amount, unit, kcal, protein, carbs, fat }) => ({ foodKey, name, amount, unit, kcal, protein, carbs, fat })) }];
  // A made-up coach and two made-up clients.
  const hours = (h: number) => new Date(Date.now() - h * 36e5);
  const session = (name: string, items: [string, number, number, number][], h: number, min: number): Workout => ({
    id: uid(), name, startedAt: new Date(+hours(h) - min * 6e4), finishedAt: hours(h),
    sets: items.flatMap(([slug, sets, reps, weight], exercisePosition) => Array.from({ length: sets }, (_, position) => ({ id: uid(), slug, exercisePosition, position, reps, weight, restSeconds: 120, done: true, kind: "work" as const }))),
  });
  const base = planFrom(templates[2]);
  // The last two as a superset: the rest comes after the second one.
  base.exercises.at(-1)!.linked = true; base.exercises.at(-2)!.restSeconds = 0;
  plans.unshift({ ...base, name: "Pull-up builder", coachId: "maya", coachNote: "Slow on the way down, about three seconds. Stop two reps before failure.", sourceId: "maya-1", sentAt: hours(4), days: [weekdayOf(day0), weekdayOf(addDays(day0, 3))].sort(), weeks: 6, startsOn: day0 });
  const monday = weekStart(day0);
  // On days the coach left free, so no day has two workouts.
  const free = [1, 2, 3, 4, 5, 6, 7].filter((d) => !plans[0].days!.includes(d));
  Object.assign(plans[1], { days: [free[0], free[3]], weeks: 6, startsOn: monday }); Object.assign(plans[2], { days: [free[2]], weeks: 6, startsOn: monday });
  const push = plans[1];
  const jonas: SampleClient = { id: "jonas", name: "Jonas", details: { sex: "male", age: 34, cm: 183, kg: 88.4, activity: "medium", goal: "lose", share: true }, eating: { diet: "all", avoid: ["peanut"] }, since: hours(24 * 60), shareFood: true, shareWeight: true, target: { kcal: 2300, protein: 160, carbs: 230, fat: 75, coachId: null, setAt: hours(24 * 30) }, plans: [{ ...push, id: uid(), coachId: "sample", sourceId: push.id, coachNote: "Add 2.5 kg once every set feels easy.", sentAt: hours(24 * 9), days: [weekdayOf(addDays(day0, -2)), weekdayOf(addDays(day0, 1))].sort(), weeks: 8, startsOn: addDays(day0, -9) }],
    weights: [87.6, 87.5, 87.2, 87.3, 87, 86.8].map((weight, i) => ({ id: uid(), day: addDays(day0, (i - 5) * 7), weight })),
    food: [2280, 2410, 2195, 2360, 2240].map((kcal, i) => ({ day: addDays(day0, -i - 1), kcal, protein: 150 + i * 4 })),
    workouts: [
      session("Leg day", [["barbell-squat", 4, 6, 102.5], ["barbell-romanian-deadlift", 3, 8, 90], ["machine-leg-press", 3, 10, 160], ["lying-leg-curl", 3, 12, 40]], 3, 64),
      session("Push", [["barbell-bench-press", 4, 6, 77.5], ["dumbbell-lateral-raise", 3, 15, 10]], 51, 47), session("Leg day", [["barbell-squat", 4, 6, 97.5], ["barbell-romanian-deadlift", 3, 8, 90]], 170, 52)] };
  jonas.workouts[1].planId = jonas.plans[0].id;
  jonas.checkIns = [{
    id: uid(), week: monday, day: day0, kg: 86.8, energy: "ok", sleep: "low", hunger: "ok", note: "Ate out twice. Slept badly before the exam.", sentTo: "sample", decision: null, reply: null, answeredAt: null, photo: null,
    advice: advise({ details: jonas.details!, target: jonas.target, setDay: addDays(day0, -30), weights: jonas.weights, food: jonas.food, today: day0 }),
  }];
  // Two earlier check-ins. This week's is still to do.
  const checkIns = [1, 2].map((ago): CheckIn => ({
    id: uid(), week: addDays(monday, -7 * ago), day: addDays(monday, -7 * ago + 2), kg: [82, 82.4][ago - 1], energy: "high", sleep: "ok", hunger: ago === 1 ? "high" : "ok", note: ago === 1 ? "Hungry on training days." : null, sentTo: "maya",
    advice: { kind: "wait", ready: null }, decision: null, reply: ago === 1 ? "That's normal this week. Move 30 g of carbs from dinner to before training." : null, answeredAt: ago === 1 ? hours(24 * 6) : null, photo: null,
  }));
  const priya: SampleClient = { id: "priya", name: "Priya", since: hours(24 * 30), shareFood: false, shareWeight: false, target: null, plans: [], weights: [], food: [],
    workouts: [session("Full body", [["barbell-squat", 3, 8, 60], ["barbell-bench-press", 3, 8, 40]], 24 * 9, 45)] };
  const latest = workouts.at(-1)!.id;
  const social: Social = { code: "sample", coaching: true, seenAt: hours(8), clientsSeenAt: hours(8), alertsSeenAt: hours(8), coach: { id: "maya", name: "Maya", since: hours(24 * 45), shareFood: true, shareWeight: false }, clients: [jonas, priya],
    likes: [{ workoutId: latest, userId: "maya", createdAt: hours(9) }],
    comments: [{ id: uid(), workoutId: latest, userId: "maya", text: "Great depth on the squats. Add 2.5 kg next week.", createdAt: hours(5) }, { id: uid(), workoutId: jonas.workouts[0].id, userId: "jonas", text: "Last set of squats was a grind. Keep the weight?", createdAt: hours(2) }] };
  return { social, checkIns, intake: { details: { sex: "male", age: 29, cm: 180, kg: 84.2, activity: "medium", goal: "gain", share: true } }, eating: { diet: "all", avoid: [] }, targets: { kcal: 2600, protein: 160, carbs: 310, fat: 80, coachId: "maya", setAt: hours(6) }, entries, own, saved, run, weights, notes: { "barbell-overhead-press": "Rack at hole 9. Squeeze glutes." }, signedIn: true, methods: { password: true, google: null }, user: { id: "sample", name: COACH ? "Sample Coach" : "Sample Lifter", email: "sample@example.com", unit: "kg" }, plans, workouts };
}
/** The tests build the preview with its samples in place. */
const first = () => (process.env.PREVIEW_SAMPLES ? samples() : blank());
function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw, (k, v) => ((k.endsWith("At") || k === "since") && v ? new Date(v) : v));
  } catch {}
  return first();
}
export const state = load();
export const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };
const fill = (next: State) => { for (const k of Object.keys(state)) delete (state as any)[k]; Object.assign(state, next); persist(); };
export const reset = () => fill(first());
export const showSamples = () => fill(samples());
