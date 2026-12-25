export type Person = { id: string; name: string };
export type FeedItem = {
  id: string; name: string; owner: Person; startedAt: Date; finishedAt: Date; hidden: boolean;
  sets: number; volume: number; records: number; likes: number; liked: boolean; comments: number;
};
export type Comment = { id: string; person: Person; text: string; createdAt: Date };
export type Activity = { id: string; person: Person; workoutId: string; workoutName: string; text: string | null; createdAt: Date; isNew: boolean };
/** Where two people stand, seen from the first one. */
export type Standing = "none" | "self" | "friends" | "sent" | "received";
export type Result = { ok: true } | { ok: false; error: string };

/** A pair of people is always stored in the same order, so it can only exist once. */
export const pairOf = (x: string, y: string) => (x < y ? { a: x, b: y } : { a: y, b: x });

/** Only invite links may be returned to after signing in, so a crafted link can't send people elsewhere. */
export const safeNext = (next: unknown) => (typeof next === "string" && /^\/add\/[a-z0-9]{1,40}$/.test(next) ? next : undefined);

export function timeAgo(date: Date, timeZone: string, now = new Date()) {
  const min = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 60000));
  if (min < 1) return "Just now";
  if (min < 60) return `${min} min ago`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} h ago`;
  if (min < 48 * 60) return "1 day ago";
  if (min < 7 * 24 * 60) return `${Math.floor(min / 1440)} days ago`;
  return date.toLocaleDateString("en", { timeZone, day: "numeric", month: "short", ...(now.getTime() - date.getTime() > 300 * 864e5 && { year: "numeric" }) });
}
