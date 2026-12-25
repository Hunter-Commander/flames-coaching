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
      <div className="flex items-center justify-between gap-3">
        <h1>{title}</h1>
        <div className="flex gap-2">
          {day !== today && <Link href="/food" className="btn-quiet !min-h-11 !px-4">Today</Link>}
          <Link href={go(addDays(day, -1))} className={arrow} aria-label="Day before"><Icon name="back" className="size-5" /></Link>
          <Link href={go(addDays(day, 1))} className={arrow} aria-label="Day after"><Icon name="next" className="size-5" /></Link>
        </div>
      </div>
      <section className="panel p-5 sm:p-6" aria-label="Totals">
        <DayTotals eaten={total(entries)} target={target} />
        {target?.coachId && target.coachId === coach?.id && <p className="mt-4 text-center text-sm text-muted">Targets set by {coach.name}</p>}
        <Link href="/food/targets" className={`mt-5 w-full ${target ? "btn-quiet !min-h-11" : "btn-light"}`}>{target ? "Change targets" : "Set daily targets"}</Link>
      </section>
      <div className="grid gap-4 md:grid-cols-2 md:items-start"><Meals key={`${day}${query.add ?? ""}`} day={day} entries={entries} recents={recents} own={own} saved={saved} start={MEALS.find((m) => m === query.add)} /></div>
      <section className="panel p-5 sm:p-6">
        <h2>Last 7 days</h2>
        {logged.length ? <p className="mt-1 text-muted">On days you logged: {whole(mean("kcal"))} kcal and {whole(mean("protein"))} g protein on average.</p> : <p className="mt-1 text-muted">Nothing logged in these days yet.</p>}
        <div className="relative mt-5 h-44">
          {target && <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-muted" style={{ bottom: 24 + (target.kcal / top) * 128 }}><span className="sr-only">Target {whole(target.kcal)} kcal</span></div>}
          <ul className="flex h-full items-end gap-1">
            {week.map((d) => (
              <li key={d.day} className="flex-1"><Link href={go(d.day)} aria-label={`${name(d.day, { weekday: "long", day: "numeric", month: "long" })}: ${whole(d.kcal)} kcal`} aria-current={d.day === day ? "date" : undefined} className="group flex h-44 flex-col items-center justify-end rounded-lg hover:bg-raised">
                <span className="relative mb-0.5 bg-surface px-0.5 text-xs tabular-nums text-muted">{d.kcal ? whole(d.kcal) : ""}</span>
                <span className="w-6 rounded-t bg-[var(--mark)]" style={{ height: (d.kcal / top) * 128 }} />
                <span className={`flex h-6 items-end text-sm ${d.day === day ? "font-semibold" : "text-muted"}`}>{name(d.day, { weekday: "short" })}</span>
              </Link></li>
            ))}
          </ul>
        </div>
        {target && <p className="mt-3 text-sm text-muted">The dashed line is your target.</p>}
      </section>
      <p className="text-sm text-muted">Food values come from the USDA National Nutrient Database, release 28. Scanned products come from <a className="underline" href="https://world.openfoodfacts.org" rel="noopener">Open Food Facts</a> under the <a className="underline" href="https://opendatacommons.org/licenses/odbl/1-0/" rel="noopener nofollow">Open Database License</a>. Brands and recipes vary, so go by the label when you have one.</p>
    </>
  );
}
