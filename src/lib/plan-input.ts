import { z } from "zod";
import { getExercise } from "./exercises";
import { toColumns } from "./plan-sets";
import { scheduleInput } from "./schedule-input";

export const slug = z.string().refine((s) => !!getExercise(s));
export const int = (min: number, max: number) => z.number().int().min(min).max(max);
export const kind = z.enum(["work", "warmup", "drop", "failure"]);
export const planInput = z.object({
  name: z.string().trim().min(1).max(80),
  items: z.array(z.object({
    slug, linked: z.boolean().default(false), sets: z.array(z.object({ kind, weight: z.number().min(0).max(1500).nullable(), reps: int(1, 100), restSeconds: int(0, 900) })).min(1).max(20),
  }).transform((i) => ({ slug: i.slug, linked: i.linked, ...toColumns(i.sets) }))).min(1).max(30).transform((all) => all.map((i, n) => ({ ...i, linked: n > 0 && i.linked }))),
  schedule: scheduleInput,
});
export type PlanInput = z.input<typeof planInput>;
