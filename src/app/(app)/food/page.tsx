import Link from "next/link";
import { Icon } from "@/components/icon";
import { DayTotals } from "@/components/macro-bars";
import { Meals } from "@/components/meals";
import { requireUser } from "@/lib/auth";
import { isDay, MEALS, total, whole } from "@/lib/food";
import { getMyCoach } from "@/lib/coach-queries";
import { getEntries, getFoodDays, getOwnFoods, getRecentFoods, getSavedMeals, getTargets } from "@/lib/food-queries";
import { dayKey, getTimeZone } from "@/lib/queries";
import { addDays } from "@/lib/stats";

export const metadata = { title: "Food" };
type Props = { searchParams: Promise<{ day?: string; add?: string }> };
const name = (day: string, o: Intl.DateTimeFormatOptions) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en", { ...o, timeZone: "UTC" });

export default async function FoodPage({ searchParams }: Props) {
  const user = await requireUser();
  const query = await searchParams;
  const today = dayKey(new Date(), await getTimeZone());
  const day = query.day && isDay(query.day) ? query.day : today;
  const from = addDays(day, -6);
  const [entries, target, days, recents, own, saved, coach] = await Promise.all([
    getEntries(user.id, day), getTargets(user.id), getFoodDays(user.id, from, day), getRecentFoods(user.id), getOwnFoods(user.id), getSavedMeals(user.id), getMyCoach(user.id),
  ]);
  const week = Array.from({ length: 7 }, (_, i) => addDays(from, i)).map((d) => ({ day: d, ...(days.find((x) => x.day === d) ?? { kcal: 0, protein: 0 }) }));
  const logged = week.filter((d) => d.kcal > 0), mean = (k: "kcal" | "protein") => logged.reduce((n, d) => n + d[k], 0) / (logged.length || 1);
  const top = Math.max(target?.kcal ?? 0, ...week.map((d) => d.kcal), 1) * 1.05;
  const title = day === today ? "Today" : day === addDays(today, -1) ? "Yesterday" : name(day, { weekday: "short", day: "numeric", month: "short" });
  const go = (d: string) => (d === today ? "/food" : `/food?day=${d}`);
  const arrow = "grid size-11 place-items-center rounded-full bg-raised hover:brightness-125";
  return (
    <>
      <div className="-mb-3 flex items-center justify-between gap-3 sm:mb-0">
        <h1>{title}</h1>
        <div className="flex gap-2">
          {day !== today && <Link href="/food" className="btn-quiet !min-h-11 !px-4">Today</Link>}
          <Link href={go(addDays(day, -1))} className={arrow} aria-label="Day before"><Icon name="back" className="size-5" /></Link>
          <Link href={go(addDays(day, 1))} className={arrow} aria-label="Day after"><Icon name="next" className="size-5" /></Link>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr] lg:gap-6">
        <section className="panel p-4 sm:p-5 lg:col-start-2" aria-label="Totals">
          <DayTotals eaten={total(entries)} target={target} />
          {target ? (
            <div className="-mb-2 mt-3 flex items-center justify-between gap-3 border-t border-line pt-1 text-sm">
              <p className="text-muted">{target.coachId && target.coachId === coach?.id ? `Targets set by ${coach.name}` : "Your daily targets"}</p>
              <Link href="/food/targets" className="flex min-h-11 shrink-0 items-center font-semibold text-link">Change targets</Link>
            </div>
          ) : <Link href="/food/targets" className="btn-light mt-4 w-full">Set daily targets</Link>}
        </section>
        <div className="lg:col-start-1 lg:row-span-2 lg:row-start-1"><Meals key={`${day}${query.add ?? ""}`} day={day} entries={entries} recents={recents} own={own} saved={saved} start={MEALS.find((m) => m === query.add)} /></div>
        <section className="panel self-start p-4 sm:p-5 lg:col-start-2">
          <h2 className="!text-lg">Last 7 days</h2>
          <p className="text-sm text-muted">{logged.length ? `Daily average: ${whole(mean("kcal"))} kcal, ${whole(mean("protein"))} g protein` : "Nothing logged in these days yet."}</p>
          {logged.length > 0 && <div className="relative mt-2 h-36">
            {target && <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-muted" style={{ bottom: 24 + (target.kcal / top) * 96 }}><span className="sr-only">Target {whole(target.kcal)} kcal</span></div>}
            <ul className="flex h-full items-end min-[360px]:gap-1">
              {week.map((d) => (
                <li key={d.day} className="min-w-0 flex-1"><Link href={go(d.day)} aria-label={`${name(d.day, { weekday: "long", day: "numeric", month: "long" })}: ${whole(d.kcal)} kcal`} aria-current={d.day === day ? "date" : undefined} className="group flex h-36 flex-col items-center justify-end rounded-lg hover:bg-raised">
                  <span className="relative mb-0.5 bg-surface px-0.5 text-xs tabular-nums text-muted max-[359px]:px-0">{d.kcal ? whole(d.kcal) : ""}</span>
                  <span className="w-6 rounded-t bg-[var(--mark)]" style={{ height: (d.kcal / top) * 96 }} />
                  <span className={`flex h-6 items-end text-sm ${d.day === day ? "font-semibold" : "text-muted"}`}>{name(d.day, { weekday: "short" })}</span>
                </Link></li>
              ))}
            </ul>
          </div>}
          {target && logged.length > 0 && <p className="mt-2 text-sm text-muted">Dashed line: your target. Days with nothing logged don't count in the average.</p>}
        </section>
      </div>
      <p className="text-sm text-muted">Food values: USDA National Nutrient Database, release 28. Scanned products: <a className="underline" href="https://world.openfoodfacts.org" rel="noopener">Open Food Facts</a>, <a className="underline" href="https://opendatacommons.org/licenses/odbl/1-0/" rel="noopener nofollow">Open Database License</a>. Go by the label when you have one.</p>
    </>
  );
}
