import type { PlanSet } from "./plan-sets";

export type Item = { slug: string; sets: number; reps: number; restSeconds: number; setList?: PlanSet[] | null; linked?: boolean };
type Row = [slug: string, sets: number, reps: number, restSeconds: number];
export type Program = {
  id: string; name: string; level: "Beginner" | "Intermediate" | "Advanced"; goal: string; weeks: number; needs: string; blurb: string;
  /** Part of the muscle map shown on the cover: x, y, width, height. */
  cover: string;
  days: { name: string; rows: Row[] }[];
};

export const programs: Program[] = [
  {
    id: "upper-lower", name: "Upper / Lower", level: "Intermediate", goal: "Strength and size", weeks: 8, needs: "Full gym", cover: "8 20 84 72",
    blurb: "Four days a week. Heavy barbell lifts first, then higher-rep work for the same muscles.",
    days: [
      { name: "Upper A", rows: [["barbell-bench-press", 4, 8, 150], ["barbell-bent-over-row", 4, 8, 150], ["dumbbell-incline-bench-press", 3, 10, 90], ["lat-pulldown", 3, 12, 90], ["dumbbell-lateral-raise", 3, 15, 60]] },
      { name: "Lower A", rows: [["barbell-squat", 4, 8, 180], ["barbell-romanian-deadlift", 3, 10, 150], ["machine-leg-press", 3, 12, 120], ["seated-leg-curl", 3, 12, 75], ["dead-bug", 3, 12, 45]] },
      { name: "Upper B", rows: [["barbell-overhead-press", 4, 8, 150], ["pull-ups", 4, 8, 120], ["dumbbell-bench-press", 3, 10, 90], ["dumbbell-single-arm-row", 3, 12, 75], ["dumbbell-curl", 3, 12, 60]] },
      { name: "Lower B", rows: [["barbell-deadlift", 3, 6, 210], ["front-squat", 3, 8, 150], ["barbell-hip-thrust", 3, 10, 120], ["lying-leg-curl", 3, 12, 75], ["dumbbell-single-leg-calf-raise", 3, 15, 45]] },
    ],
  },
  {
    id: "push-pull-legs", name: "Push, Pull, Legs", level: "Advanced", goal: "Muscle size", weeks: 6, needs: "Full gym", cover: "98 20 84 72",
    blurb: "Six days a week. Each muscle gets trained twice, with a barbell day and a dumbbell and machine day.",
    days: [
      { name: "Push 1", rows: [["barbell-bench-press", 4, 8, 150], ["barbell-overhead-press", 3, 10, 120], ["machine-pec-fly", 3, 12, 75], ["dumbbell-lateral-raise", 4, 15, 60]] },
      { name: "Pull 1", rows: [["barbell-bent-over-row", 4, 8, 150], ["pull-ups", 3, 8, 120], ["cable-row-bar-standing-row", 3, 12, 75], ["ez-bar-preacher-curl", 3, 12, 60]] },
      { name: "Legs 1", rows: [["barbell-squat", 4, 8, 180], ["barbell-romanian-deadlift", 3, 10, 150], ["machine-leg-press", 3, 12, 120], ["dumbbell-single-leg-calf-raise", 4, 15, 45]] },
      { name: "Push 2", rows: [["dumbbell-incline-bench-press", 4, 10, 120], ["dumbbell-seated-overhead-press", 3, 10, 90], ["push-up", 3, 15, 60], ["dumbbell-decline-skullcrusher", 3, 12, 60]] },
      { name: "Pull 2", rows: [["lat-pulldown", 4, 10, 90], ["dumbbell-single-arm-row", 3, 12, 75], ["straight-arm-lat-pulldown", 3, 12, 60], ["dumbbell-hammer-curl", 3, 12, 60]] },
      { name: "Legs 2", rows: [["barbell-hip-thrust", 4, 10, 120], ["bulgarian-split-squat", 3, 10, 90], ["seated-leg-curl", 3, 12, 75], ["dead-bug", 3, 12, 45]] },
    ],
  },
  {
    id: "first-barbell", name: "First Barbell", level: "Beginner", goal: "Learn the big lifts", weeks: 6, needs: "Barbell, rack and bench", cover: "98 84 84 72",
    blurb: "Three full-body days a week. The same few lifts, often enough to get good at them.",
    days: [
      { name: "Day A", rows: [["barbell-squat", 3, 8, 150], ["barbell-bench-press", 3, 8, 150], ["barbell-bent-over-row", 3, 8, 120], ["supermans", 3, 12, 45]] },
      { name: "Day B", rows: [["barbell-deadlift", 3, 6, 180], ["barbell-overhead-press", 3, 8, 120], ["glute-bridge", 3, 12, 60], ["dead-bug", 3, 10, 45]] },
      { name: "Day C", rows: [["barbell-squat", 3, 8, 150], ["barbell-incline-bench-press", 3, 8, 120], ["barbell-romanian-deadlift", 3, 10, 120], ["push-up", 3, 10, 60]] },
    ],
  },
  {
    id: "home-dumbbells", name: "Home Dumbbells", level: "Beginner", goal: "Muscle at home", weeks: 6, needs: "Dumbbells and a bench", cover: "8 72 84 72",
    blurb: "Three days a week with one pair of dumbbells. Short rests keep it under an hour.",
    days: [
      { name: "Upper", rows: [["dumbbell-bench-press", 4, 10, 90], ["dumbbell-single-arm-row", 4, 10, 60], ["dumbbell-seated-overhead-press", 3, 10, 75], ["dumbbell-curl", 3, 12, 45]] },
      { name: "Lower", rows: [["dumbbell-goblet-squat", 4, 12, 90], ["dumbbell-reverse-lunge", 3, 10, 75], ["glute-bridge", 3, 15, 60], ["dumbbell-single-leg-calf-raise", 3, 15, 45]] },
      { name: "Full body", rows: [["dumbbell-squat", 3, 12, 90], ["dumbbell-incline-bench-press", 3, 12, 75], ["dumbbell-single-arm-row", 3, 12, 60], ["supermans", 3, 12, 45], ["dead-bug", 3, 10, 45]] },
    ],
  },
];
export const getProgram = (id: string) => programs.find((p) => p.id === id);

/**
 * How a week differs from the plan as written. Reps come down by 2 each phase, so weights can go up,
 * and the last week drops a set from every exercise to recover.
 */
export function phaseOf(p: Program, week: number) {
  if (week >= p.weeks) return { label: "Easy week", cut: 0, fewerSets: 1 };
  const phase = Math.min(2, Math.floor((week - 1) / Math.ceil((p.weeks - 1) / 3)));
  return { label: `Phase ${phase + 1}`, cut: phase * 2, fewerSets: 0 };
}
export function itemsFor(p: Program, week: number, day: number): Item[] {
  const { cut, fewerSets } = phaseOf(p, week);
  return p.days[day - 1].rows.map(([slug, sets, reps, restSeconds]) => ({
    slug, sets: Math.max(2, sets - fewerSets), reps: Math.max(5, reps - cut), restSeconds,
  }));
}

export type RunProgress = { week: number; day: number; done: Set<string>; finished: boolean };
/** The first day not trained yet, in order. */
export function progressOf(p: Program, trained: { week: number | null; day: number | null }[]): RunProgress {
  const done = new Set(trained.map((t) => `${t.week}-${t.day}`));
  for (let week = 1; week <= p.weeks; week++)
    for (let day = 1; day <= p.days.length; day++) if (!done.has(`${week}-${day}`)) return { week, day, done, finished: false };
  return { week: p.weeks, day: p.days.length, done, finished: true };
}
