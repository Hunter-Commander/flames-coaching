// Sample data, kept in this browser only.
import { getProgram, itemsFor } from "@/lib/programs";
import { templates } from "@/lib/templates";
export type Item = { id: string; slug: string; sets: number; reps: number; restSeconds: number };
export type Plan = { id: string; name: string; exercises: Item[] };
export type WSet = { id: string; slug: string; exercisePosition: number; position: number; weight: number; reps: number; restSeconds: number; done: boolean; kind: "work" | "warmup" | "drop" | "failure" };
export type Workout = { id: string; planId?: string; runId?: string; programWeek?: number; programDay?: number; name: string; startedAt: Date; finishedAt: Date | null; sets: WSet[] };
type State = { signedIn: boolean; user: { id: string; name: string; email: string; unit: "kg" | "lb" }; plans: Plan[]; workouts: Workout[];
  run: { id: string; programId: string } | null; weights: { id: string; day: string; weight: number }[]; notes: Record<string, string> };
export const uid = () => crypto.randomUUID();
export const planFrom = (t: (typeof templates)[number]): Plan => ({
  id: uid(), name: t.name, exercises: t.items.map(([slug, sets, reps, restSeconds]) => ({ id: uid(), slug, sets, reps, restSeconds })),
});
const KEY = "barload-preview-3";

function seed(): State {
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
  return { run, weights, notes: { "barbell-overhead-press": "Rack at hole 9. Squeeze glutes." }, signedIn: true, user: { id: "sample", name: "Sample Lifter", email: "sample@example.com", unit: "kg" }, plans, workouts };
}
function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw, (k, v) => (k.endsWith("At") && v ? new Date(v) : v));
  } catch {}
  return seed();
}
export const state = load();
export const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };
export const reset = () => { Object.assign(state, seed()); persist(); };
