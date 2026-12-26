// Same functions as src/lib/actions.ts, writing the sample data.
import { keepSets } from "@/lib/groups";
import { startingSets, toColumns } from "@/lib/plan-sets";
import { templates } from "@/lib/templates";
import { go, refresh } from "./navigation";
import { getProgram, itemsFor, progressOf } from "@/lib/programs";
import { dayKey, getActiveRun, getActiveWorkout, getLastSets, getPlan, getTimeZone } from "./queries";
import { persist, planFrom, state, uid, type Item, type Workout } from "./store";
const fail = (error: string) => ({ ok: false as const, error });
const to = (path: string) => { persist(); go(path); };

export async function savePlan(id: string | null, input: any) {
  if (!input.name.trim()) return fail("Give the routine a name.");
  const old = state.plans.find((p) => p.id === id), when = old?.coachId ? {} : { days: input.schedule?.days ?? null, weeks: input.schedule?.weeks ?? null, startsOn: input.schedule?.startsOn ?? null };
  const next = { ...old, ...when, id: id ?? uid(), name: input.name.trim(), exercises: input.items.map((i: any) => ({ slug: i.slug, linked: !!i.linked, ...toColumns(i.sets), id: uid() })) };
  state.plans = [next, ...state.plans.filter((p) => p.id !== id)];
  to("/plans");
  return { ok: true as const };
}
export async function addTemplate(id: string) { state.plans.unshift(planFrom(templates.find((t) => t.id === id)!)); persist(); refresh(); }
export async function deletePlan(id: string) { state.plans = state.plans.filter((p) => p.id !== id); to("/plans"); }
async function create(items: Omit<Item, "id">[], values: Partial<Workout> & { name: string }) {
  const active = await getActiveWorkout("");
  if (active) return go(`/workout/${active.id}`);
  const last = await getLastSets("", items.map((e) => e.slug));
  const id = uid();
  state.workouts.push({
    ...values, id, startedAt: new Date(), finishedAt: null,
    sets: items.flatMap((e, exercisePosition) => startingSets(e, last[e.slug]).map((s, position) => ({ ...s, id: uid(), slug: e.slug, linked: e.linked, exercisePosition, position, done: false }))),
  });
  to(`/workout/${id}`);
}
export async function startWorkout(planId: string | null) {
  const plan = planId ? await getPlan("", planId) : undefined;
  await create(plan?.exercises ?? [], { planId: plan?.id, name: plan?.name ?? "Open workout" });
}
export async function startProgramDayAt(week: number, day: number) {
  const run = state.run!, program = getProgram(run.programId)!;
  await create(itemsFor(program, week, day), { name: program.days[day - 1].name, runId: run.id, programWeek: week, programDay: day });
}
export async function startProgramDay() {
  const run = await getActiveRun(""), program = run && getProgram(run.programId);
  if (!run || !program) return go("/programs");
  const at = progressOf(program, run.trained);
  if (!at.finished) await create(itemsFor(program, at.week, at.day), { name: program.days[at.day - 1].name, runId: run.id, programWeek: at.week, programDay: at.day });
}
export async function startProgram(programId: string) { state.run = { id: uid(), programId }; to("/today?split=program"); }
export async function endProgram() { state.run = null; persist(); refresh(); }
export async function saveNote(slug: string, text: string) { if (text.trim()) state.notes[slug] = text.trim(); else delete state.notes[slug]; persist(); return { ok: true as const }; }
export async function setExerciseUnit(slug: string, unit: "kg" | "lb") {
  const { [slug]: _, ...rest } = state.units ?? {};
  state.units = unit === state.user.unit ? rest : { ...rest, [slug]: unit };
  persist(); refresh();
}
export async function logBodyWeight(weight: number) {
  if (!(weight >= 20 && weight <= 500)) return fail("Enter a weight between 20 and 500 kg.");
  const day = dayKey(new Date(), await getTimeZone());
  state.weights = [...state.weights.filter((w) => w.day !== day), { id: uid(), day, weight }];
  persist(); refresh();
  return { ok: true as const };
}
export async function deleteBodyWeight(id: string) { state.weights = state.weights.filter((w) => w.id !== id); persist(); refresh(); }
export const lastSetsFor = async (slug: string) => (await getLastSets("", [slug]))[slug] ?? [];
function write(id: string, sets: any[], finish: boolean) {
  const w = state.workouts.find((x) => x.id === id && !x.finishedAt);
  if (!w) return fail("This workout was already finished or discarded.");
  const keep = finish ? keepSets(sets, (s) => s.done && s.reps > 0) : sets;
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
