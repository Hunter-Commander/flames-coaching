"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { startProgramDay, startWorkout } from "@/lib/actions";
import { Icon, type IconName } from "./icon";
import { Submit } from "./submit";

type Props = { active: { id: string; name: string; startedAt: number } | null; plans: { id: string; name: string; detail: string }[]; next: { name: string; detail: string } | null };
const tabs: [string, string, IconName][] = [
  ["/today", "Workout", "exercises"], ["/food", "Food", "food"], ["/exercises", "Exercises", "search"], ["/progress", "Progress", "chart"],
];

/** The meal it probably is by the clock. */
const mealNow = () => { const h = new Date().getHours(); return h < 11 ? "breakfast" : h < 16 ? "lunch" : h < 22 ? "dinner" : "snacks"; };

export function Nav({ active, plans, next }: Props) {
  const path = usePathname();
  const sheet = useRef<HTMLDialogElement>(null);
  useEffect(() => sheet.current?.close(), [path]);
  // While logging, the whole screen belongs to the workout.
  if (active && path === `/workout/${active.id}`) return null;

  const tab = ([href, label, icon]: (typeof tabs)[number]) => {
    const on = path.startsWith(href) || (href === "/today" && (path.startsWith("/plans") || path.startsWith("/programs"))) || (href === "/progress" && path.startsWith("/history"));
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
    <>
      <div className="fixed inset-x-0 bottom-0 z-20 sm:static">
        {active && path !== "/today" && <Resume {...active} />}
        <nav aria-label="Main" className="border-t border-line bg-bg/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl sm:border-0 sm:bg-transparent sm:backdrop-blur-none">
          <ul className="flex items-center px-1 sm:gap-1 sm:px-0">
            {tabs.slice(0, 2).map(tab)}
            <li className="grid flex-1 place-items-center sm:order-last sm:ml-3 sm:flex-none">
              {active
                ? <Link href={`/workout/${active.id}`} aria-label="Continue workout" className="btn-blue !size-13 !rounded-full !p-0 sm:!h-11 sm:!min-h-0"><Icon name="play" /></Link>
                : <button aria-label="Add" onClick={() => sheet.current?.showModal()} className="btn-blue !size-13 !rounded-full !p-0 sm:!h-11 sm:!min-h-0"><Icon name="plus" weight={2.6} /></button>}
            </li>
            {tabs.slice(2).map(tab)}
          </ul>
        </nav>
      </div>
      <dialog ref={sheet} className="sheet" aria-label="Add" onClick={(e) => { if (e.target === sheet.current) sheet.current?.close(); }}>
        <div className="flex max-h-[80dvh] flex-col gap-4 overflow-y-auto p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between"><h2>Start a workout</h2>
            <button className="btn-text -mr-3" aria-label="Close" onClick={() => sheet.current?.close()}><Icon name="close" /></button></div>
          <Link href={`/food?add=${mealNow()}`} className="btn-quiet" onClick={() => sheet.current?.close()}><Icon name="food" />Log food</Link>
          {next && (
            <form action={startProgramDay}>
              <Submit className="flex w-full items-center justify-between gap-4 rounded-2xl bg-ink p-4 text-left text-bg transition active:scale-[0.98]">
                <span><span className="block text-lg font-semibold">{next.name}</span><span className="text-sm">{next.detail}</span></span><Icon name="play" />
              </Submit>
            </form>
          )}
          {plans.map((p) => (
            <form key={p.id} action={startWorkout.bind(null, p.id)}>
              <Submit className="flex w-full items-center justify-between gap-4 rounded-2xl bg-raised p-4 text-left transition hover:brightness-125 active:scale-[0.98]">
                <span><span className="block text-lg font-semibold">{p.name}</span><span className="text-sm text-muted">{p.detail}</span></span><Icon name="play" />
              </Submit>
            </form>
          ))}
          <form action={startWorkout.bind(null, null)}><Submit className="btn-quiet w-full">Empty workout</Submit></form>
        </div>
      </dialog>
    </>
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
