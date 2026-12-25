"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon, type IconName } from "./icon";

type Props = { active: { id: string; name: string; startedAt: number } | null };
const tabs: [string, string, IconName][] = [["/today", "Workout", "exercises"], ["/food", "Food", "food"], ["/progress", "Progress", "chart"]];

export function Nav({ active }: Props) {
  const path = usePathname();
  // While logging, the whole screen belongs to the workout.
  if (active && path === `/workout/${active.id}`) return null;

  const tab = ([href, label, icon]: (typeof tabs)[number]) => {
    // Looking at a planned workout belongs to Workout. The builder, library and logs open from Progress.
    const under = /^\/(plans\/[^/]+\/view|programs\/[^/]+\/day)$/.test(path) ? "/today" : /^\/(plans|programs|history|exercises)/.test(path) ? "/progress" : path;
    const on = under.startsWith(href);
    return (
      <li key={href} className="flex-1 sm:flex-none">
        <Link href={href} aria-current={on ? "page" : undefined}
          className={`flex h-16 flex-col items-center justify-center gap-1 text-[13px] font-medium leading-none transition-colors sm:h-11 sm:rounded-full sm:px-4 sm:text-base ${on ? "text-ink sm:bg-raised" : "text-muted hover:text-ink"}`}>
          <Icon name={icon} className="size-6 sm:hidden" weight={on ? 2.6 : 1.9} />
          {label}
        </Link>
      </li>
    );
  };
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 sm:static">
      {active && path !== "/today" && <Resume {...active} />}
      <nav aria-label="Main" className="border-t border-line bg-bg/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl sm:border-0 sm:bg-transparent sm:backdrop-blur-none">
        <ul className="flex items-center px-1 sm:gap-1 sm:px-0">
          {tabs.map(tab)}
          {active && path !== "/today" && <li className="ml-3 hidden sm:block"><Link href={`/workout/${active.id}`} className="btn-blue !min-h-11 !rounded-full !px-4"><Icon name="play" className="size-4" />Continue workout</Link></li>}
        </ul>
      </nav>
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
    <Link href={`/workout/${id}`} className="mx-3 mb-2 flex items-center justify-between gap-3 rounded-2xl bg-accent px-4 py-3 text-white shadow-2xl sm:hidden">
      <span className="truncate font-semibold">{name}</span>
      <span className="flex shrink-0 items-center gap-1 tabular-nums">{now ? `${Math.max(0, Math.floor((now - startedAt) / 60000))} min` : ""}<Icon name="next" className="size-5" /></span>
    </Link>
  );
}
