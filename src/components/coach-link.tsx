"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "./icon";

export function CoachLink({ news }: { news: number }) {
  // The header doesn't reload between pages, so it remembers here what was already seen.
  const here = usePathname() === "/coach", [seen, setSeen] = useState(0), n = news > seen ? news : 0;
  useEffect(() => { if (here) setSeen(news); }, [here, news]);
  return (
    <Link href="/coach" aria-current={here ? "page" : undefined} aria-label={n ? `Coach, ${n} new` : "Coach"}
      className={`relative flex h-11 items-center gap-2 rounded-full px-3.5 font-semibold transition hover:brightness-125 ${here ? "pill" : "glass"}`}>
      <Icon name="coach" className="size-5.5" />Coach
      {n > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-xs font-semibold tabular-nums text-on-accent">{n > 9 ? "9+" : n}</span>}
    </Link>
  );
}
