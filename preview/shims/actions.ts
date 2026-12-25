// Same functions as src/lib/actions.ts, writing the sample data.
import { templates } from "@/lib/templates";
import { go, refresh } from "./navigation";
import { getActiveWorkout, getLastSets, getPlan } from "./queries";
import { persist, planFrom, state, uid } from "./store";
const fail = (error: string) => ({ ok: false as const, error });
const to = (path: string) => { persist(); go(path); };

export async function savePlan(id: string | null, input: any) {
  if (!input.name.trim()) return fail("Give the plan a name.");
  const next = { id: id ?? uid(), name: input.name.trim(), exercises: input.items.map((i: any) => ({ ...i, id: uid() })) };
  state.plans = [next, ...state.plans.filter((p) => p.id !== id)];
  to("/plans");
  return { ok: true as const };
}
export async function addTemplate(id: string) { state.plans.unshift(planFrom(templates.find((t) => t.id === id)!)); persist(); refresh(); }
export async function deletePlan(id: string) { state.plans = state.plans.filter((p) => p.id !== id); to("/plans"); }
export async function startWorkout(planId: string | null) {
  const active = await getActiveWorkout("");
  if (active) return go(`/workout/${active.id}`);
  const plan = planId ? await getPlan("", planId) : undefined;
  const last = await getLastSets("", plan?.exercises.map((e) => e.slug) ?? []);
  const id = uid();
  state.workouts.push({
    id, planId: plan?.id, name: plan?.name ?? "Open workout", startedAt: new Date(), finishedAt: null,
    sets: (plan?.exercises ?? []).flatMap((e, exercisePosition) => Array.from({ length: e.sets }, (_, position) => ({
      id: uid(), slug: e.slug, exercisePosition, position, reps: e.reps, restSeconds: e.restSeconds, done: false,
      weight: (last[e.slug]?.[position] ?? last[e.slug]?.at(-1))?.weight ?? 0,
    }))),
  });
  to(`/workout/${id}`);
}
export const lastSetsFor = async (slug: string) => (await getLastSets("", [slug]))[slug] ?? [];
function write(id: string, sets: any[], finish: boolean) {
  const w = state.workouts.find((x) => x.id === id && !x.finishedAt);
  if (!w) return fail("This workout was already finished or discarded.");
  const keep = finish ? sets.filter((s) => s.done && s.reps > 0) : sets;
  if (finish && !keep.length) return fail("Tick off at least one set first, or discard the workout.");
  w.sets = keep.map((s) => ({ ...s, id: uid() }));
  if (finish) w.finishedAt = new Date();
  persist();
  return { ok: true as const };
}
export type SetInput = any;
export const saveSets = async (id: string, sets: any[]) => write(id, sets, false);
export const finishWorkout = async (id: string, sets: any[]) => write(id, sets, true);
export async function deleteWorkout(id: string) { state.workouts = state.workouts.filter((w) => w.id !== id); to("/today"); }
export async function setUnit(unit: any) { state.user.unit = unit; persist(); refresh(); }
