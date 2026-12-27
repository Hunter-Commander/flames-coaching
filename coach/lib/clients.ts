import type { Person } from "@/lib/coaching";

export type FeedItem = {
  id: string; name: string; owner: Person; startedAt: Date; finishedAt: Date;
  sets: number; volume: number; records: number; liked: boolean; comments: number; isNew: boolean;
};
export type Client = Person & { since: Date; last: Date | null; week: number; waiting: boolean };

/** A client who hasn't trained for a week, counted from when they joined if they never have. */
export const needsCheckIn = (c: Client) => quietDays(c) >= 7;
export const quietDays = (c: Client, now = Date.now()) => Math.floor((now - Math.max(+(c.last ?? 0), +c.since)) / 864e5);
