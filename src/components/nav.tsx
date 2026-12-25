"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon, type IconName } from "./icon";
import { LinkTabs } from "./tabs";

type Props = { active: { id: string; name: string; startedAt: number } | null };
const tabs: [string, string, IconName][] = [["/today", "Workout", "exercises"], ["/food", "Food", "food"], ["/progress", "Progress", "chart"]];

export function Nav({ active }: Props) {
  const path = usePathname();
  // While logging, the whole screen belongs to the workout.
  if (active && path === `/workout/${active.id}`) return null;

  const on = (href: string) => path.startsWith(href) || (href === "/today" && ["/plans", "/programs", "/history", "/exercises"].some((p) => path.startsWith(p)));
  const away = active && path !== "/today";
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 bg-linear-to-t from-bg from-40% px-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))] sm:static sm:flex sm:items-center sm:gap-3 sm:bg-none sm:p-0">
      {away && <Resume {...active} />}
      <LinkTabs label="Main" className="shadow-2xl ring-1 ring-line sm:shadow-none" items={tabs.map(([href, label, icon]) => ({ href, label, icon, on: on(href) }))} />
      {away && <Link href={`/workout/${active.id}`} className="btn-blue !hidden !min-h-11 !rounded-full !px-4 sm:!inline-flex"><Icon name="play" className="size-4" />Continue workout</Link>}
    </div>
  );
}

function Resume({ id, name, startedAt }: { id: string; name: string; startedAt: number }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 20000);
    return () => clearInterval(t);
  }, []);
  return (
    <Link href={`/workout/${id}`} className="mb-2 flex items-center justify-between gap-3 rounded-2xl bg-accent px-4 py-3 text-white shadow-2xl sm:hidden">
      <span className="truncate font-semibold">{name}</span>
      <span className="flex shrink-0 items-center gap-1 tabular-nums">{now ? `${Math.max(0, Math.floor((now - startedAt) / 60000))} min` : ""}<Icon name="next" className="size-5" /></span>
    </Link>
  );
}
