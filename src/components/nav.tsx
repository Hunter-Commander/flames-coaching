"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { getRest, watchRest } from "@/lib/rest";
import { Icon, type IconName } from "./icon";
import { LinkTabs } from "./tabs";

type Props = { active: { id: string; name: string; startedAt: number } | null };
const tabs: [string, string, IconName][] = [["/today", "Workout", "exercises"], ["/food", "Food", "food"], ["/progress", "Progress", "chart"]];

export function Nav({ active }: Props) {
  const path = usePathname();
  // While logging, the whole screen belongs to the workout.
  if (active && path === `/workout/${active.id}`) return null;

  const on = (href: string) => path.startsWith(href) || (href === "/progress" && ["/check-in", "/rewards"].includes(path)) || (href === "/today" && ["/plans", "/programs", "/history", "/exercises"].some((p) => path.startsWith(p)));
  const away = active && path !== "/today";
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 edge-bottom px-4 pb-[calc(0.5rem+env(safe-area-inset-bottom))] sm:static sm:flex sm:items-center sm:gap-3 sm:bg-none sm:p-0">
      {away && <Resume {...active} />}
      <LinkTabs label="Main" className="float mx-auto max-w-74 sm:mx-0 sm:max-w-none" items={tabs.map(([href, label, icon]) => ({ href, label, icon, on: on(href) }))} />
      {away && <Link href={`/workout/${active.id}`} className="btn-primary !hidden !min-h-11 !rounded-full !px-4 sm:!inline-flex"><Icon name="play" className="size-4" />Continue workout</Link>}
    </div>
  );
}

function Resume({ id, name, startedAt }: { id: string; name: string; startedAt: number }) {
  const [now, setNow] = useState<number | null>(null);
  const running = useSyncExternalStore(watchRest, getRest, () => null), rest = running?.workout === id ? running : null;
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), rest && !rest.over ? 500 : 20000);
    return () => clearInterval(t);
  }, [rest]);
  const left = rest && now ? Math.max(0, Math.ceil((rest.end - now) / 1000)) : 0;
  return (
    <Link href={`/workout/${id}`} className="mb-2 flex items-center justify-between gap-3 lead rounded-(--corner) px-4 py-3 sm:hidden">
      <span className="truncate font-semibold">{name}</span>
      <span className="flex shrink-0 items-center gap-1 tabular-nums">{rest?.over ? "Rest over" : left ? `Rest ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : now ? `${Math.max(0, Math.floor((now - startedAt) / 60000))} min` : ""}<Icon name="next" className="size-5" /></span>
    </Link>
  );
}
