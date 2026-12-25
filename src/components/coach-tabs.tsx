import Link from "next/link";
/** Only for people who have a coach and also coach others. */
export function CoachTabs({ on }: { on: "coach" | "clients" }) {
  return (
    <nav aria-label="Coach" className="flex rounded-2xl bg-surface p-1 sm:max-w-sm">
      {([["coach", "/coach", "My coach"], ["clients", "/coach/clients", "My clients"]] as const).map(([id, href, label]) =>
        <Link key={id} href={href} aria-current={on === id ? "page" : undefined} className={`flex-1 ${on === id ? "btn-light" : "btn-text"}`}>{label}</Link>)}
    </nav>
  );
}
