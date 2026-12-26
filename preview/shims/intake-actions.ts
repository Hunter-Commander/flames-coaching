// Same functions as src/lib/intake-actions.ts, writing the sample data.
import type { Eating } from "@/lib/diet";
import type { Result } from "@/lib/coaching";
import { planFor, type IntakeInput, type Saved } from "@/lib/intake";
import { go, refresh } from "./navigation";
import { persist, state, uid } from "./store";
export async function saveIntake({ name, unit, ...details }: IntakeInput): Promise<Saved> {
  const e = planFor(details), day = new Date().toLocaleDateString("sv-SE"), coach = state.social.coach;
  Object.assign(state.user, { name, unit });
  state.intake = { details };
  state.weights = [...state.weights.filter((w) => w.day !== day), { id: uid(), day, weight: details.kg }];
  const kept = !!coach && state.targets?.coachId === coach.id;
  if (e && !kept) state.targets = { kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat, coachId: null, setAt: new Date() };
  persist();
  return { ok: true, estimate: e, targets: state.targets, kept: kept ? coach!.name : null };
}
export async function skipIntake() { state.intake ??= { details: null }; persist(); go("/today"); }
export async function setShareDetails(on: boolean): Promise<Result> { if (state.intake?.details) state.intake.details.share = on; persist(); refresh(); return { ok: true }; }
export async function saveEating(e: Eating): Promise<Result> { state.eating = e; persist(); refresh(); return { ok: true }; }
