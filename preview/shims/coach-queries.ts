// Same functions as src/lib/coach-queries.ts, reading the sample data.
import type { Activity, Coaching, Person, Standing } from "@/lib/coaching";
import { state } from "./store";
const social = () => state.social;
const me = (): Person => ({ id: state.user.id, name: state.user.name, image: state.user.image ?? null });
const person = (id: string): Person => id === "maya" ? { id, name: "Maya", image: null } : me();
export const getProfile = async (_: string) => social();
export const getCoachByCode = async (code: string) => (code === social().code ? me() : code === "mayacoach" ? { id: "maya", name: "Maya", image: null } : undefined);
export const getMyCoach = async (_: string): Promise<Coaching | undefined> => { const c = social().coach; return c ? { ...c, image: null } : undefined; };
export const getStanding = async (_: string, id: string): Promise<Standing> => (id === state.user.id ? "self" : !social().coach ? "none" : social().coach!.id === id ? "client" : "taken");
export const getReactions = async (id: string) => ({
  likes: social().likes.filter((l) => l.workoutId === id).map((l) => person(l.userId)),
  comments: social().comments.filter((c) => c.workoutId === id).map((c) => ({ ...c, person: person(c.userId) })),
});
function list(names: Map<string, string>, seenAt: Date): Activity[] {
  return [...social().likes.map((l) => ({ ...l, id: `${l.workoutId}:${l.userId}`, text: null })), ...social().comments]
    .filter((x) => names.has(x.workoutId) && x.userId !== state.user.id).sort((a, b) => +b.createdAt - +a.createdAt).slice(0, 5)
    .map((x) => ({ id: x.id, person: person(x.userId), workoutId: x.workoutId, workoutName: names.get(x.workoutId)!, text: x.text, createdAt: x.createdAt, isNew: x.createdAt > seenAt }));
}
export const getFeedback = async (_: string, seenAt: Date) => list(new Map(state.workouts.map((w) => [w.id, w.name])), seenAt);
export async function getNews(_: string) {
  const s = social();
  return s.coach ? (await getFeedback("", s.seenAt)).filter((a) => a.isNew).length + state.plans.filter((p) => p.coachId && p.sentAt! > s.seenAt).length + (state.checkIns ?? []).filter((c) => c.answeredAt && c.answeredAt > s.seenAt && (c.reply || c.decision === "kept")).length + Number(!!state.targets?.coachId && state.targets.setAt! > s.seenAt) : 0;
}
