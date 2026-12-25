// Same functions as src/lib/friend-actions.ts, writing the sample data.
import type { Result } from "@/lib/friends";
import { savePlan } from "./actions";
import { getVisibleWorkout } from "./friend-queries";
import { refresh } from "./navigation";
import { persist, state, uid } from "./store";
const saved = (): Result => { persist(); refresh(); return { ok: true }; };
export async function acceptFriend(id: string) { state.social.friends.find((f) => f.id === id)!.standing = "friends"; return saved(); }
export const requestFriend = async (code: string) => acceptFriend(code);
export async function removeFriend(id: string) {
  const s = state.social, mine = new Set(state.workouts.map((w) => w.id)), theirs = new Set(s.friends.find((f) => f.id === id)?.workouts.map((w) => w.id));
  const keep = (x: { userId: string; workoutId: string }) => !(x.userId === id && mine.has(x.workoutId)) && !(x.userId === state.user.id && theirs.has(x.workoutId));
  s.likes = s.likes.filter(keep); s.comments = s.comments.filter(keep); s.friends = s.friends.filter((f) => f.id !== id);
  return saved();
}
export async function resetCode() { state.social.code = uid().replaceAll("-", "").slice(0, 14); return saved(); }
export async function setSharing(on: boolean) { state.social.sharing = on; return saved(); }
export async function setHidden(id: string, hidden: boolean) { state.workouts.find((w) => w.id === id)!.hidden = hidden; return saved(); }
export async function markSeen() { state.social.seenAt = new Date(); persist(); }
export async function setLike(workoutId: string, on: boolean): Promise<Result> {
  state.social.likes = state.social.likes.filter((l) => l.workoutId !== workoutId || l.userId !== state.user.id);
  if (on) state.social.likes.push({ workoutId, userId: state.user.id, createdAt: new Date() });
  persist();
  return { ok: true };
}
export async function addComment(workoutId: string, text: string) { state.social.comments.push({ id: uid(), workoutId, userId: state.user.id, text: text.trim(), createdAt: new Date() }); return saved(); }
export async function deleteComment(id: string) { state.social.comments = state.social.comments.filter((c) => c.id !== id); return saved(); }
export async function copyWorkout(id: string): Promise<Result> {
  const w = (await getVisibleWorkout("", id))!, items = new Map<number, any>();
  for (const s of w.sets) { const i = items.get(s.exercisePosition); if (i) i.sets++; else items.set(s.exercisePosition, { slug: s.slug, sets: 1, reps: s.reps, restSeconds: s.restSeconds }); }
  return savePlan(null, { name: w.name, items: [...items.values()] });
}
