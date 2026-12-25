export type Person = { id: string; name: string };
export type FeedItem = {
  id: string; name: string; owner: Person; startedAt: Date; finishedAt: Date;
  sets: number; volume: number; records: number; liked: boolean; comments: number; isNew: boolean;
};
export type Comment = { id: string; person: Person; text: string; createdAt: Date };
export type Activity = { id: string; person: Person; workoutId: string; workoutName: string; text: string | null; createdAt: Date; isNew: boolean };
export type Coaching = Person & { since: Date; shareFood: boolean; shareWeight: boolean };
export type Client = Person & { since: Date; last: Date | null; week: number };
/** Where someone stands with the coach whose link they opened. */
export type Standing = "none" | "self" | "client" | "taken";
export type Result = { ok: true } | { ok: false; error: string };

/** A client who hasn't trained for a week, counted from when they joined if they never have. */
export const needsCheckIn = (c: Client, now = Date.now()) => now - Math.max(+(c.last ?? 0), +c.since) >= 7 * 864e5;

/** Accepts a whole invite link or just its code. */
export const codeFrom = (text: string) => text.trim().match(/(?:^|\/join\/)([a-z0-9]{6,40})\/?(?:[?#].*)?$/)?.[1];

/** Only invite links may be returned to after signing in, so a crafted link can't send people elsewhere. */
export const safeNext = (next: unknown) => (typeof next === "string" && /^\/join\/[a-z0-9]{1,40}$/.test(next) ? next : undefined);

export function timeAgo(date: Date, timeZone: string, midSentence = false) {
  const now = new Date();
  const min = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 60000));
  if (min < 1) return midSentence ? "just now" : "Just now";
  if (min < 60) return `${min} min ago`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} h ago`;
  if (min < 48 * 60) return "1 day ago";
  if (min < 7 * 24 * 60) return `${Math.floor(min / 1440)} days ago`;
  return date.toLocaleDateString("en", { timeZone, day: "numeric", month: "short", ...(now.getTime() - date.getTime() > 300 * 864e5 && { year: "numeric" }) });
}
