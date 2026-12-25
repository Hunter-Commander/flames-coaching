"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "./icon";

/** The header doesn't reload between pages, so it remembers here that new activity was seen. */
export function FriendsLink({ requests, activity }: { requests: number; activity: number }) {
  const path = usePathname(), here = path.startsWith("/friends");
  const [seen, setSeen] = useState(0);
  useEffect(() => { if (path === "/friends") setSeen(activity); }, [path, activity]);
  const n = requests + (activity > seen ? activity : 0);
  return (
    <Link href="/friends" aria-current={here ? "page" : undefined} aria-label={n ? `Friends, ${n} new` : "Friends"}
      className={`relative grid size-11 place-items-center rounded-full transition hover:brightness-125 ${here ? "bg-ink text-bg" : "bg-raised"}`}>
      <Icon name="friends" className="size-5.5" />
      {n > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-xs font-semibold tabular-nums text-white">{n > 9 ? "9+" : n}</span>}
    </Link>
  );
}
