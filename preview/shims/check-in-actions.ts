// Same functions as src/lib/check-in-actions.ts, writing the sample data.
import { advise, stillFits, type CheckInInput } from "@/lib/check-in";
import type { Result } from "@/lib/coaching";
import { addDays, weekStart } from "@/lib/stats";
import { getFoodDays } from "./food-queries";
import { refresh } from "./navigation";
import { persist, state, uid } from "./store";
const saved = (): Result => { persist(); refresh(); return { ok: true }; };
export async function saveCheckIn({ photo, send, note, ...rest }: CheckInInput): Promise<Result> {
  const today = new Date().toLocaleDateString("sv-SE"), week = weekStart(today), old = state.checkIns?.find((c) => c.week === week), target = state.targets;
  state.weights = [...state.weights.filter((w) => w.day !== today), { id: uid(), day: today, weight: rest.kg }];
  const advice = advise({ details: state.intake?.details ?? null, target, setDay: target?.setAt?.toLocaleDateString("sv-SE") ?? null, weights: state.weights, food: await getFoodDays("", addDays(today, -14), addDays(today, -1)), today });
  state.checkIns = [...(state.checkIns ?? []).filter((c) => c !== old), { ...rest, id: old?.id ?? uid(), week, day: today, note: note.trim() || null, sentTo: (send && state.social.coach?.id) || null, advice, decision: null, reply: null, answeredAt: null, photo: photo === undefined ? old?.photo ?? null : photo }];
  return saved();
}
export async function decideAdvice(id: string, take: boolean): Promise<Result> {
  const c = state.checkIns!.find((x) => x.id === id)!;
  if (!stillFits(c.advice, state.targets)) return { ok: false, error: "Your targets have changed since this check-in." };
  if (take) state.targets = { ...c.advice.to, coachId: null, setAt: new Date() };
  c.decision = take ? "took" : "kept";
  return saved();
}
export async function deleteCheckIn(id: string) { state.checkIns = state.checkIns?.filter((c) => c.id !== id); return saved(); }
