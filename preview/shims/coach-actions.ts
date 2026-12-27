// Same functions as src/lib/coach-actions.ts, writing the sample data.
import type { Result } from "@/lib/coaching";
import { refresh } from "./navigation";
import { persist, state, uid } from "./store";
const saved = (): Result => { persist(); refresh(); return { ok: true }; };
const s = () => state.social;
export async function joinCoach(_: string) { s().coach = { id: "maya", name: "Maya", since: new Date(), shareFood: false, shareWeight: false }; return saved(); }
export async function leaveCoach() { s().coach = null; for (const p of state.plans) { p.coachId = p.sourceId = p.startsOn = null; } if (state.targets) state.targets.coachId = null; for (const c of state.checkIns ?? []) c.sentTo = null; if (state.intake?.details) state.intake.details.share = false; return saved(); }
export async function setShare(what: "food" | "weight", on: boolean) { s().coach![what === "food" ? "shareFood" : "shareWeight"] = on; return saved(); }
export async function setHidden(id: string, hidden: boolean) { state.workouts.find((w) => w.id === id)!.hidden = hidden; return saved(); }
export async function markSeen() { s().seenAt = new Date(); persist(); }
export async function addComment(workoutId: string, text: string) { s().comments.push({ id: uid(), workoutId, userId: state.user.id, text: text.trim(), createdAt: new Date() }); return saved(); }
export async function deleteComment(id: string) { s().comments = s().comments.filter((c) => c.id !== id); return saved(); }
