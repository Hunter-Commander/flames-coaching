// Sample data, kept in this browser only.
import { templates } from "@/lib/templates";
export type Item = { id: string; slug: string; sets: number; reps: number; restSeconds: number };
export type Plan = { id: string; name: string; exercises: Item[] };
export type WSet = { id: string; slug: string; exercisePosition: number; position: number; weight: number; reps: number; restSeconds: number; done: boolean };
export type Workout = { id: string; planId?: string; name: string; startedAt: Date; finishedAt: Date | null; sets: WSet[] };
type State = { signedIn: boolean; user: { id: string; name: string; email: string; unit: "kg" | "lb" }; plans: Plan[]; workouts: Workout[] };
export const uid = () => crypto.randomUUID();
export const planFrom = (t: (typeof templates)[number]): Plan => ({
  id: uid(), name: t.name, exercises: t.items.map(([slug, sets, reps, restSeconds]) => ({ id: uid(), slug, sets, reps, restSeconds })),
});
const KEY = "barload-preview-2";

function seed(): State {
  const plans = [planFrom(templates[0]), planFrom(templates[1])];
  const start = [[80, 60, 50, 35, 70], [20, 20, 22.5, 15, 10]];
  const workouts = Array.from({ length: 27 }, (_, n): Workout => {
    // About three sessions a week, taking turns between the two plans. The latest was yesterday.
    const ago = 1 + Math.round((26 - n) * 2.35), plan = plans[n % 2 === 0 ? 1 : 0], turn = Math.floor(n / 2);
    const startedAt = new Date(Date.now() - ago * 864e5); startedAt.setHours(18, 5 + n, 0, 0);
    return {
      id: uid(), planId: plan.id, name: plan.name, startedAt, finishedAt: new Date(startedAt.getTime() + (46 + (n * 7) % 13) * 60000),
      sets: plan.exercises.flatMap((e, exercisePosition) => Array.from({ length: e.sets }, (_, position) => ({
        id: uid(), slug: e.slug, exercisePosition, position, restSeconds: e.restSeconds, done: true,
        weight: Math.round((start[n % 2 === 0 ? 1 : 0][exercisePosition] + (turn - (turn > 6 ? 1 : 0)) * (exercisePosition % 2 ? 1.25 : 2.5) * (n % 2 ? 1 : 0.4)) / 2.5) * 2.5,
        reps: e.reps - (position === e.sets - 1 && turn % 4 === 2 ? 1 : 0),
      }))),
    };
  });
  return { signedIn: true, user: { id: "sample", name: "Sample Lifter", email: "sample@example.com", unit: "kg" }, plans, workouts };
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
