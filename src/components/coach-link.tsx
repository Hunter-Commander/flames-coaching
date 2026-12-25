"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "./icon";

/** The header doesn't reload between pages, so it remembers here what was already seen on a page. */
function useNew(count: number, page: string) {
  const path = usePathname(), [seen, setSeen] = useState(0);
  useEffect(() => { if (path === page) setSeen(count); }, [path, page, count]);
  return count > seen ? count : 0;
}

export function CoachLink({ news }: { news: number }) {
  const here = usePathname() === "/coach", n = useNew(news, "/coach");
  return (
    <Link href="/coach" aria-current={here ? "page" : undefined} aria-label={n ? `Coach, ${n} new` : "Coach"}
      className={`relative flex h-11 items-center gap-2 rounded-full px-3.5 font-semibold transition hover:brightness-125 ${here ? "pill" : "glass"}`}>
      <Icon name="coach" className="size-5.5" />Coach
      {n > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-xs font-semibold tabular-nums text-on-accent">{n > 9 ? "9+" : n}</span>}
    </Link>
  );
}

/** Clients are reached from Settings, so a dot here says when there is news from them. */
export function SettingsLink({ initial, news }: { initial: string; news: number }) {
  const n = useNew(news, "/coach/clients");
  return (
    <Link href="/settings" aria-label={n ? `Settings, ${n} new from clients` : "Settings"} className="relative grid size-11 place-items-center glass rounded-full font-semibold uppercase transition hover:brightness-125">
      {initial}{n > 0 && <span className="absolute right-0 top-0 size-3 rounded-full bg-accent" />}
    </Link>
  );
}
