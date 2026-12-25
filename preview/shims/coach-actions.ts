// Same functions as src/lib/coach-actions.ts, writing the sample data.
import type { Result } from "@/lib/coaching";
import { go, refresh } from "./navigation";
import { persist, state, uid } from "./store";
const saved = (): Result => { persist(); refresh(); return { ok: true }; };
const s = () => state.social;
export async function startCoaching() { s().coaching = true; persist(); go("/coach/clients"); }
export async function stopCoaching() { s().coaching = false; persist(); go("/settings"); return { ok: true as const }; }
export async function joinCoach(_: string) { s().coach = { id: "maya", name: "Maya", since: new Date(), shareFood: false, shareWeight: false }; return saved(); }
export async function leaveCoach() { s().coach = null; for (const p of state.plans) { p.coachId = p.sourceId = p.startsOn = null; } if (state.targets) state.targets.coachId = null; return saved(); }
export async function removeClient(id: string) { s().clients = s().clients.filter((c) => c.id !== id); persist(); go("/coach/clients"); return { ok: true as const }; }
export async function setShare(what: "food" | "weight", on: boolean) { s().coach![what === "food" ? "shareFood" : "shareWeight"] = on; return saved(); }
export async function setHidden(id: string, hidden: boolean) { state.workouts.find((w) => w.id === id)!.hidden = hidden; return saved(); }
export async function resetCode() { s().code = uid().replaceAll("-", "").slice(0, 14); return saved(); }
export async function markSeen(list: "coach" | "clients") { s()[list === "coach" ? "seenAt" : "clientsSeenAt"] = new Date(); persist(); }
export async function assignRoutine({ planId, clientIds, note, schedule }: { planId: string; clientIds: string[]; note: string; schedule: { days: number[]; weeks: number; startsOn: string } | null }) {
  const plan = state.plans.find((p) => p.id === planId)!;
  for (const c of s().clients.filter((x) => clientIds.includes(x.id))) {
    const old = c.plans.find((p) => p.sourceId === planId);
    c.plans = [{ ...plan, id: old?.id ?? uid(), coachId: state.user.id, sourceId: planId, coachNote: note.trim() || null, sentAt: new Date(), days: schedule?.days ?? null, weeks: schedule?.weeks ?? null, startsOn: schedule?.startsOn ?? null }, ...c.plans.filter((p) => p !== old)];
  }
  return saved();
}
export async function setClientTargets(id: string, t: any): Promise<Result> {
  if (!(t.kcal >= 800 && t.kcal <= 10000)) return { ok: false, error: "Check the numbers. Calories need to be between 800 and 10,000." };
  s().clients.find((c) => c.id === id)!.target = { ...t, coachId: state.user.id, setAt: new Date() };
  return saved();
}
export async function takeBackRoutine(id: string) { for (const c of s().clients) c.plans = c.plans.filter((p) => p.id !== id); return saved(); }
export async function setLike(workoutId: string, on: boolean): Promise<Result> {
  s().likes = s().likes.filter((l) => l.workoutId !== workoutId);
  if (on) s().likes.push({ workoutId, userId: state.user.id, createdAt: new Date() });
  persist();
  return { ok: true };
}
export async function addComment(workoutId: string, text: string) { s().comments.push({ id: uid(), workoutId, userId: state.user.id, text: text.trim(), createdAt: new Date() }); return saved(); }
export async function deleteComment(id: string) { s().comments = s().comments.filter((c) => c.id !== id); return saved(); }
