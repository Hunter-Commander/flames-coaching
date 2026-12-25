"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "./icon";

/** The header doesn't reload between pages, so it remembers here what was already seen. */
export function CoachLink({ fromCoach, fromClients, clientsOnly }: { fromCoach: number; fromClients: number; clientsOnly: boolean }) {
  const path = usePathname(), here = path.startsWith("/coach");
  const [seen, setSeen] = useState({ coach: 0, clients: 0 });
  useEffect(() => {
    if (path === "/coach") setSeen((s) => ({ ...s, coach: fromCoach }));
    if (path === "/coach/clients") setSeen((s) => ({ ...s, clients: fromClients }));
  }, [path, fromCoach, fromClients]);
  const coach = fromCoach > seen.coach ? fromCoach : 0, clients = fromClients > seen.clients ? fromClients : 0, n = coach + clients;
  return (
    <Link href={clientsOnly || (clients && !coach) ? "/coach/clients" : "/coach"} aria-current={here ? "page" : undefined} aria-label={n ? `Coach, ${n} new` : "Coach"}
      className={`relative flex h-11 items-center gap-2 rounded-full px-3.5 font-semibold transition hover:brightness-125 ${here ? "bg-ink text-bg" : "bg-raised"}`}>
      <Icon name="coach" className="size-5.5" />Coach
      {n > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-xs font-semibold tabular-nums text-white">{n > 9 ? "9+" : n}</span>}
    </Link>
  );
}
