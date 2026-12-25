// Same functions as src/lib/coach-queries.ts, reading the sample data.
import type { Activity, Client, Coaching, FeedItem, Person, Standing } from "@/lib/coaching";
import { isRecord } from "@/lib/stats";
import { getBests } from "./queries";
import { state } from "./store";
const social = () => state.social;
const me = (): Person => ({ id: state.user.id, name: state.user.name });
const person = (id: string): Person => { const p = [social().coach, ...social().clients].find((x) => x?.id === id); return p ? { id, name: p.name } : id === "maya" ? { id, name: "Maya" } : me(); };
export const getProfile = async (_: string) => social();
export const getCoachByCode = async (code: string) => (code === social().code ? me() : code === "mayacoach" ? { id: "maya", name: "Maya" } : undefined);
export const getMyCoach = async (_: string): Promise<Coaching | undefined> => social().coach ?? undefined;
export const getClient = async (_: string, id: string): Promise<Coaching | undefined> => social().clients.find((c) => c.id === id);
export const getStanding = async (_: string, id: string): Promise<Standing> => (id === state.user.id ? "self" : !social().coach ? "none" : social().coach!.id === id ? "client" : "taken");
export const getClients = async (_: string): Promise<Client[]> => social().clients.map((c) => ({
  id: c.id, name: c.name, since: c.since, last: c.workouts[0]?.finishedAt ?? null, week: c.workouts.filter((w) => +w.finishedAt! > Date.now() - 7 * 864e5).length,
}));
const all = () => social().clients.flatMap((c) => c.workouts.map((w) => ({ owner: person(c.id), w })));
export async function getClientWorkout(_: string, id: string) { const hit = all().find((x) => x.w.id === id); return hit && { ...hit.w, hidden: false, owner: hit.owner }; }
export async function getFeed(_: string, o: { before?: Date; who?: string; seenAt?: Date } = {}) {
  const rows = all().filter((x) => (!o.who || x.owner.id === o.who) && (!o.before || x.w.finishedAt! < o.before)).sort((a, b) => +b.w.finishedAt! - +a.w.finishedAt!);
  const items = await Promise.all(rows.map(async ({ owner, w }): Promise<FeedItem> => {
    const sets = w.sets.filter((s) => s.kind !== "warmup"), bests = await getBests(owner.id, sets.map((s) => s.slug), w.startedAt);
    return {
      id: w.id, name: w.name, owner, startedAt: w.startedAt, finishedAt: w.finishedAt!, sets: sets.length, volume: sets.reduce((n, s) => n + s.weight * s.reps, 0),
      records: new Set(sets.filter((s) => isRecord(s, bests[s.slug])).map((s) => s.slug)).size, liked: social().likes.some((l) => l.workoutId === w.id),
      comments: social().comments.filter((c) => c.workoutId === w.id).length, isNew: !!o.seenAt && w.finishedAt! > o.seenAt,
    };
  }));
  return { items, more: null };
}
export const getReactions = async (id: string, _?: unknown) => ({
  likes: social().likes.filter((l) => l.workoutId === id).map((l) => person(l.userId)),
  comments: social().comments.filter((c) => c.workoutId === id).map((c) => ({ ...c, person: person(c.userId) })),
});
function list(names: Map<string, string>, seenAt: Date): Activity[] {
  return [...social().likes.map((l) => ({ ...l, id: `${l.workoutId}:${l.userId}`, text: null })), ...social().comments]
    .filter((x) => names.has(x.workoutId) && x.userId !== state.user.id).sort((a, b) => +b.createdAt - +a.createdAt).slice(0, 5)
    .map((x) => ({ id: x.id, person: person(x.userId), workoutId: x.workoutId, workoutName: names.get(x.workoutId)!, text: x.text, createdAt: x.createdAt, isNew: x.createdAt > seenAt }));
}
export const getFeedback = async (_: string, seenAt: Date) => list(new Map(state.workouts.map((w) => [w.id, w.name])), seenAt);
export const getReplies = async (_: string, seenAt: Date) => list(new Map(all().map((x) => [x.w.id, x.w.name])), seenAt);
export async function getSentRoutines(_: string, id: string) {
  const c = social().clients.find((x) => x.id === id)!;
  return c.plans.map((p) => ({ ...p, sourceId: p.sourceId ?? null, sentAt: p.sentAt ?? null, times: c.workouts.filter((w) => w.planId === p.id).map((w) => w.startedAt) }));
}
export const getCopies = async (_: string) => social().clients.flatMap((c) => c.plans.map((p) => ({ clientId: c.id, sourceId: p.sourceId!, note: p.coachNote ?? null, days: p.days ?? null, weeks: p.weeks ?? null, startsOn: p.startsOn ?? null })));
export async function getNews(_: string) {
  const s = social();
  return {
    fromCoach: s.coach ? (await getFeedback("", s.seenAt)).filter((a) => a.isNew).length + state.plans.filter((p) => p.coachId && p.sentAt! > s.seenAt).length + Number(!!state.targets?.coachId && state.targets.setAt! > s.seenAt) : 0,
    fromClients: (await getReplies("", s.clientsSeenAt)).filter((a) => a.isNew).length + all().filter((x) => x.w.finishedAt! > s.clientsSeenAt).length,
  };
}
