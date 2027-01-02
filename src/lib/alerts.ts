import type { Person } from "./coaching";
import { plural, shortDay } from "./schedule";

/** What a coach can be told about. The first three stay on top until they're dealt with. */
export type AlertKind = "checkin" | "quiet" | "ending" | "comment" | "workout" | "joined" | "left";
export type Alert = {
  id: string; kind: AlertKind; person: Person; at: Date; unread: boolean;
  /** The workout, for the kinds that are about one. */
  ref: string | null; title: string | null;
  /** A comment's text, or the last planned day. */
  text: string | null;
};
export const isTodo = (a: Alert) => a.kind === "checkin" || a.kind === "quiet" || a.kind === "ending";

/** Kinds a coach can switch off on their phone. */
export const alertGroups = {
  checkin: ["Check-ins", "When a client sends their weekly check-in."],
  comment: ["Comments", "When a client writes on a workout."],
  workout: ["Finished workouts", "Each time a client finishes one they share with you."],
  people: ["New and leaving clients", "When someone joins with your link or leaves."],
  daily: ["Morning reminder", "One message, only on days when a client has gone quiet, a plan is ending or a check-in is still waiting."],
} as const;
export type AlertGroup = keyof typeof alertGroups;

export function alertText(a: Pick<Alert, "kind" | "person" | "title" | "text" | "at">, today: string): { title: string; detail: string | null } {
  const name = a.person.name;
  switch (a.kind) {
    case "checkin": return { title: `${name} sent a check-in`, detail: "Waiting for your answer" };
    case "quiet": return { title: `No workout from ${name} for ${plural(Math.max(7, Math.floor((Date.now() - +a.at) / 864e5) + 7), "day")}`, detail: "A short message can help them restart." };
    case "ending": return { title: `${name}'s plan ${a.text! < today ? "ended" : "ends"} ${a.text === today ? "today" : `on ${shortDay(a.text!)}`}`, detail: "Send a routine with new days to keep them going." };
    case "comment": return { title: `${name} commented on ${a.title}`, detail: a.text };
    case "workout": return { title: `${name} finished ${a.title}`, detail: null };
    case "joined": return { title: `${name} is now your client`, detail: "Send them their first routine." };
    case "left": return { title: `${name} stopped training with you`, detail: "They keep the routines you sent." };
  }
}
export function alertPath(a: Pick<Alert, "kind" | "person" | "ref">) {
  const client = `/clients/${a.person.id}`;
  return a.kind === "left" ? null : a.kind === "workout" ? `/workout/${a.ref}` : a.kind === "comment" ? `/workout/${a.ref}#comments` : a.kind === "checkin" ? `${client}#check-in` : a.kind === "ending" ? `${client}#routines` : client;
}
