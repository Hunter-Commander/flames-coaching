import { LinkTabs } from "./tabs";
/** Only for people who have a coach and also coach others. */
export function CoachTabs({ on }: { on: "coach" | "clients" }) {
  return <LinkTabs label="Coach" className="well sm:max-w-sm" items={[{ href: "/coach", label: "My coach", on: on === "coach" }, { href: "/coach/clients", label: "My clients", on: on === "clients" }]} />;
}
