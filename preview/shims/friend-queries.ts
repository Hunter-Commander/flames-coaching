// Same functions as src/lib/friend-queries.ts, reading the sample data.
import type { Activity, FeedItem, Person, Standing } from "@/lib/friends";
import { isRecord } from "@/lib/stats";
import { getBests, getHistory } from "./queries";
import { state, type Workout } from "./store";
const social = () => state.social;
const me = (): Person => ({ id: state.user.id, name: state.user.name });
const person = (id: string): Person => { const f = social().friends.find((x) => x.id === id); return f ? { id, name: f.name } : me(); };
export const getProfile = async (_: string) => social();
export const getPersonByCode = async (code: string) => (code === social().code ? me() : code === "priya" ? person("priya") : undefined);
export const getStanding = async (_: string, other: string): Promise<Standing> => (other === state.user.id ? "self" : social().friends.find((f) => f.id === other)?.standing ?? "none");
export async function getPeople(_: string) {
  const pick = (s: string) => social().friends.filter((f) => f.standing === s).map((f) => person(f.id));
  return { friends: pick("friends"), received: pick("received"), sent: pick("sent") };
}
const visible = (): { owner: Person; w: Workout }[] => [
  ...state.workouts.filter((w) => w.finishedAt).map((w) => ({ owner: me(), w })),
  ...social().friends.filter((f) => f.standing === "friends").flatMap((f) => f.workouts.map((w) => ({ owner: person(f.id), w }))),
];
export async function getVisibleWorkout(_: string, id: string) {
  const hit = visible().find((x) => x.w.id === id);
  return hit && { ...hit.w, hidden: !!hit.w.hidden, owner: hit.owner };
}
export async function getFeed(_: string, o: { before?: Date; who?: string } = {}) {
  const all = visible().filter((x) => (!o.who || x.owner.id === o.who) && (!o.before || x.w.finishedAt! < o.before)).sort((a, b) => +b.w.finishedAt! - +a.w.finishedAt!);
  const items = await Promise.all(all.slice(0, 20).map(async ({ owner, w }): Promise<FeedItem> => {
    const sets = w.sets.filter((s) => s.kind !== "warmup"), bests = await getBests(owner.id, sets.map((s) => s.slug), w.startedAt), likes = social().likes.filter((l) => l.workoutId === w.id);
    return {
      id: w.id, name: w.name, owner, startedAt: w.startedAt, finishedAt: w.finishedAt!, hidden: !!w.hidden, sets: sets.length, volume: sets.reduce((n, s) => n + s.weight * s.reps, 0),
      records: new Set(sets.filter((s) => isRecord(s, bests[s.slug])).map((s) => s.slug)).size, likes: likes.length, liked: likes.some((l) => l.userId === state.user.id), comments: social().comments.filter((c) => c.workoutId === w.id).length,
    };
  }));
  return { items, more: all.length > 20 ? items.at(-1)!.finishedAt : null };
}
export const getReactions = async (id: string) => ({
  likes: social().likes.filter((l) => l.workoutId === id).map((l) => person(l.userId)),
  comments: social().comments.filter((c) => c.workoutId === id).map((c) => ({ ...c, person: person(c.userId) })),
});
export async function getActivity(_: string, seenAt: Date): Promise<Activity[]> {
  const mine = new Map((await getHistory("")).map((w) => [w.id, w.name]));
  return [...social().likes.map((l) => ({ ...l, id: `${l.workoutId}:${l.userId}`, text: null })), ...social().comments]
    .filter((x) => mine.has(x.workoutId) && x.userId !== state.user.id).sort((a, b) => +b.createdAt - +a.createdAt).slice(0, 5)
    .map((x) => ({ id: x.id, person: person(x.userId), workoutId: x.workoutId, workoutName: mine.get(x.workoutId)!, text: x.text, createdAt: x.createdAt, isNew: x.createdAt > seenAt }));
}
export const getNews = async (_: string) => ({ requests: (await getPeople("")).received.length, activity: (await getActivity("", social().seenAt)).filter((a) => a.isNew).length });
