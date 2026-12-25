// Sample data, kept in this browser only.
import { templates } from "@/lib/templates";
export type Item = { id: string; slug: string; sets: number; reps: number; restSeconds: number };
export type Plan = { id: string; name: string; exercises: Item[] };
export type WSet = { id: string; slug: string; exercisePosition: number; position: number; weight: number; reps: number; restSeconds: number; done: boolean };
export type Workout = { id: string; name: string; startedAt: Date; finishedAt: Date | null; sets: WSet[] };
type State = { signedIn: boolean; user: { id: string; name: string; email: string; unit: "kg" | "lb" }; plans: Plan[]; workouts: Workout[] };
export const uid = () => crypto.randomUUID();
export const planFrom = (t: (typeof templates)[number]): Plan => ({
  id: uid(), name: t.name, exercises: t.items.map(([slug, sets, reps, restSeconds]) => ({ id: uid(), slug, sets, reps, restSeconds })),
});
const KEY = "barload-preview-1";

function seed(): State {
  const start = [80, 60, 50, 35, 70], step = [2.5, 1.25, 1.25, 1.25, 2.5];
  const workouts = [32, 29, 25, 22, 18, 15, 11, 8, 4, 1].map((ago, n): Workout => {
    const startedAt = new Date(Date.now() - ago * 864e5); startedAt.setHours(18, 10 + n, 0, 0);
    return {
      id: uid(), name: templates[0].name, startedAt, finishedAt: new Date(startedAt.getTime() + (48 + (n * 7) % 13) * 60000),
      sets: templates[0].items.flatMap(([slug, sets, reps, restSeconds], exercisePosition) => Array.from({ length: sets }, (_, position) => ({
        id: uid(), slug, exercisePosition, position, restSeconds, done: true,
        weight: Math.round((start[exercisePosition] + step[exercisePosition] * (n - (n > 5 ? 1 : 0))) / 2.5) * 2.5,
        reps: reps - (position === 2 && n % 4 === 3 ? 1 : 0),
      }))),
    };
  });
  return {
    signedIn: true, user: { id: "sample", name: "Sample Lifter", email: "sample@example.com", unit: "kg" },
    plans: [planFrom(templates[0]), planFrom(templates[2])], workouts,
  };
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
