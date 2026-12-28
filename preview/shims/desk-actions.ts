// Same functions as coach/lib/actions.ts, writing the sample data.
import type { Result } from "@/lib/coaching";
import { stillFits } from "@/lib/check-in";
import { toColumns } from "@/lib/plan-sets";
import { go, refresh } from "./navigation";
import { persist, state, uid } from "./store";
const saved = (): Result => { persist(); refresh(); return { ok: true }; };
const s = () => state.social;
export async function turnOnCoaching() { s().coaching = true; persist(); }
export async function startCoaching() { await turnOnCoaching(); go("/clients"); }
export async function stopCoaching() { s().coaching = false; persist(); go("/set-up"); return { ok: true as const }; }
export async function removeClient(id: string) { s().clients = s().clients.filter((c) => c.id !== id); for (const p of state.plans) if (p.forClientId === id) p.forClientId = null; persist(); go("/clients"); return { ok: true as const }; }
export async function resetCode() { s().code = uid().replaceAll("-", "").slice(0, 14); return saved(); }
export async function markSeen() { s().clientsSeenAt = new Date(); persist(); }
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
export async function answerCheckIn({ id, decision, reply }: { id: string; decision: "took" | "kept" | null; reply: string }): Promise<Result> {
  const client = s().clients.find((c) => c.checkIns?.some((x) => x.id === id))!, item = client.checkIns!.find((x) => x.id === id)!;
  if (decision === "took" && stillFits(item.advice, client.target)) client.target = { ...item.advice.to, coachId: state.user.id, setAt: new Date() };
  Object.assign(item, { answeredAt: new Date(), ...(decision && { decision }), ...(reply.trim() && { reply: reply.trim() }) });
  return saved();
}
export async function saveClientRoutine(clientId: string, id: string | null, input: any): Promise<Result> {
  const next = { id: id ?? uid(), name: input.name.trim(), forClientId: clientId, exercises: input.items.map((i: any) => ({ slug: i.slug, linked: !!i.linked, ...toColumns(i.sets), id: uid() })) };
  state.plans = id ? state.plans.map((p) => (p.id === id ? next : p)) : [next, ...state.plans];
  const copy = s().clients.find((c) => c.id === clientId)!.plans.find((p) => p.sourceId === next.id);
  if (copy) Object.assign(copy, { name: next.name, exercises: next.exercises, sentAt: new Date() });
  persist();
  go(id ? `/clients/${clientId}` : `/assign?client=${clientId}&routine=${next.id}`);
  return { ok: true };
}
export async function deleteClientRoutine(clientId: string, id: string) {
  state.plans = state.plans.filter((p) => p.id !== id);
  for (const c of s().clients) c.plans = c.plans.filter((p) => p.sourceId !== id);
  persist(); go(`/clients/${clientId}`);
}
export async function takeBackRoutine(id: string) { for (const c of s().clients) c.plans = c.plans.filter((p) => p.id !== id); return saved(); }
export async function setLike(workoutId: string, on: boolean): Promise<Result> {
  s().likes = s().likes.filter((l) => l.workoutId !== workoutId);
  if (on) s().likes.push({ workoutId, userId: state.user.id, createdAt: new Date() });
  persist();
  return { ok: true };
}
export async function commentOnClient(workoutId: string, text: string) { s().comments.push({ id: uid(), workoutId, userId: state.user.id, text: text.trim(), createdAt: new Date() }); return saved(); }
