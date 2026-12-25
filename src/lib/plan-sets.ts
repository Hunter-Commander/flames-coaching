import type { SetKind } from "./schema";

/** One planned set. Weight is in kilograms; without one, the workout starts from what the person lifted last time. */
export type PlanSet = { kind: SetKind; weight: number | null; reps: number; restSeconds: number };
type Columns = { sets: number; reps: number; restSeconds: number; setList?: PlanSet[] | null };

/** The sets of a planned exercise, one by one. */
export const setsOf = (e: Columns): PlanSet[] => e.setList ?? Array.from({ length: e.sets }, () => ({ kind: "work", weight: null, reps: e.reps, restSeconds: e.restSeconds }));

const same = (a: PlanSet, b: PlanSet) => a.kind === b.kind && a.weight === b.weight && a.reps === b.reps && a.restSeconds === b.restSeconds;

/** How an exercise is stored. The list is only kept when "4 sets of 8" can't say it. */
export function toColumns(list: PlanSet[]) {
  const main = list.find((s) => s.kind === "work") ?? list[0];
  const plain = list.every((s) => same(s, main)) && main.kind === "work" && main.weight === null;
  return { sets: list.length, reps: main.reps, restSeconds: main.restSeconds, setList: plain ? null : list };
}

/** What a coach sends: sets, reps and rest. Weights and set types they planned for themselves stay behind. */
export const forClient = (e: Columns) => toColumns(setsOf(e).map((s) => ({ ...s, kind: "work", weight: null })));

/** The reps to beat before going heavier. None when the plan sets the weights or changes the reps from set to set. */
export function targetReps(e: Columns) {
  const work = setsOf(e).filter((s) => s.kind !== "warmup");
  return work.length && work.every((s) => s.weight === null && s.reps === work[0].reps) ? work[0].reps : undefined;
}

/** The sets a workout opens with. Warm-ups aren't in `last`, so they only get a weight from the plan. */
export function startingSets(e: Columns, last: { weight: number }[] = []) {
  let n = 0;
  return setsOf(e).map((s) => {
    const before = s.kind === "warmup" ? undefined : last[n++] ?? last.at(-1);
    return { ...s, weight: s.weight ?? before?.weight ?? 0 };
  });
}
