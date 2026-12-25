import Link from "next/link";
import { BodyMap } from "@/components/body-map";
import { BodyWeight } from "@/components/body-weight";
import { Icon, type IconName } from "@/components/icon";
import { WeeklyBars } from "@/components/weekly-bars";
import { requireUser } from "@/lib/auth";
import { exercises, getExercise } from "@/lib/exercises";
import { getProgram, progressOf } from "@/lib/programs";
import { dayKey, formatDate, getActiveRun, getBodyWeights, getHistory, getPlans, getSetCounts, getTimeZone } from "@/lib/queries";
import { plural } from "@/lib/schedule";
import { addDays, muscleSets, toLevels, weekStart, weekStreak } from "@/lib/stats";
import { formatDuration, formatVolume, fromKg } from "@/lib/units";

export const metadata = { title: "Progress" };
const MILESTONES = [1, 5, 10, 25, 50, 100, 200, 365, 500, 1000];

export default async function Progress() {
  const user = await requireUser();
  const [history, counts, weights, tz, plans, run] = await Promise.all([
    getHistory(user.id, { limit: 5000 }), getSetCounts(user.id, new Date(Date.now() - 7 * 864e5)), getBodyWeights(user.id), getTimeZone(), getPlans(user.id), getActiveRun(user.id),
  ]);
  const today = dayKey(new Date(), tz), monday = weekStart(today);
  const days = history.map((w) => dayKey(w.startedAt, tz));
  const minutes = history.map((w) => Math.max(1, Math.round((w.finishedAt.getTime() - w.startedAt.getTime()) / 60000)));
  const streak = weekStreak(days, today);
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

  const weeks = Array.from({ length: 12 }, (_, i) => addDays(monday, (i - 11) * 7)).map((start) => {
    const at = days.flatMap((d, i) => (weekStart(d) === start ? [i] : []));
    return {
      label: new Date(`${start}T12:00:00Z`).toLocaleDateString("en", { day: "numeric", month: "short", timeZone: "UTC" }),
      minutes: sum(at.map((i) => minutes[i])), volume: Math.round(fromKg(sum(at.map((i) => history[i].volume)), user.unit)), sets: sum(at.map((i) => history[i].sets)),
    };
  });
  const month = days.filter((d) => d.slice(0, 7) === today.slice(0, 7)).length;
  const last30 = days.filter((d) => d > addDays(today, -30)).length;
  const volume = Math.round(fromKg(sum(history.map((w) => w.volume)), user.unit));
  const hours = sum(minutes) / 60;
  const tiles = [
    [history.length.toLocaleString("en"), "", "Workouts"],
    [String(month), "", "This month"],
    [hours < 10 ? hours.toFixed(1) : Math.round(hours).toLocaleString("en"), "h", "Trained"],
    [volume >= 1e6 ? `${(volume / 1e6).toFixed(1)}M` : volume >= 1e4 ? `${Math.round(volume / 1e3)}K` : volume.toLocaleString("en"), user.unit, "Lifted"],
  ];
  const byMuscle = muscleSets(counts.map((c) => { const e = getExercise(c.slug); return { muscles: e?.muscles ?? [], secondary: e?.secondary ?? [], sets: c.sets }; }));
  const top = Object.entries(byMuscle).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const earned = MILESTONES.filter((n) => history.length >= n), next = MILESTONES.find((n) => history.length < n);

  const program = run && getProgram(run.programId), at = program && progressOf(program, run.trained);
  const links: [string, IconName, string, string][] = [
    ...(program && at ? [["/today?split=program", "play", program.name, at.finished ? "Complete" : `Week ${at.week} of ${program.weeks}`] as [string, IconName, string, string]] : []),
    ["/plans", "edit", "Workout builder", plural(plans.length, "routine")],
    ["/exercises", "exercises", "Exercise library", `${exercises.length} moves`],
    ["/history", "history", "Workout logs", `${history.length} logged`],
  ];

  return (
    <>
      <h1 className="-mb-3 sm:mb-0">Progress</h1>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
        <div className="flex min-w-0 flex-col gap-4 lg:gap-6">
          <section className="panel p-4 sm:p-5">
            <div className="flex items-baseline justify-between gap-4"><h2 className="!text-lg">This week</h2>{streak > 0 && <p className="text-sm text-muted"><strong className="font-semibold text-ink">{streak} {streak === 1 ? "week" : "weeks"}</strong> in a row</p>}</div>
            <ol className="mt-2 grid grid-cols-7 text-center text-sm">
              {Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((day) => {
                const hit = days.includes(day);
                return (
                  <li key={day} className="flex flex-col items-center gap-1">
                    <span className={day === today ? "font-semibold" : "text-muted"}>{new Date(`${day}T12:00:00Z`).toLocaleDateString("en", { weekday: "short", timeZone: "UTC" })}</span>
                    <span className={`grid size-8 place-items-center rounded-full tabular-nums ${hit ? "bg-ink text-bg" : day === today ? "border-2 border-ink" : "bg-raised text-muted"}`}>
                      {hit ? <><Icon name="check" className="size-4" weight={3.2} /><span className="sr-only">Trained</span></> : Number(day.slice(8))}
                    </span>
                  </li>
                );
              })}
            </ol>
            <div className="mt-4 border-t border-line pt-3"><WeeklyBars weeks={weeks} unit={user.unit} /></div>
          </section>
          <nav aria-label="Your training" className="panel overflow-hidden">
            <ul className="divide-y divide-line">
              {links.map(([href, icon, title, note]) => (
                <li key={href}><Link href={href} className="flex min-h-11 items-center gap-3 px-4 transition hover:bg-raised sm:px-5">
                  <Icon name={icon} className="size-5 shrink-0 text-link" /><span className="min-w-0 flex-1 truncate font-semibold">{title}</span>
                  <span className="shrink-0 text-sm text-muted">{note}</span><Icon name="next" className="size-4 shrink-0 text-muted" /></Link></li>
              ))}
            </ul>
          </nav>
          <section className="panel p-4 sm:p-5"><BodyWeight entries={weights} unit={user.unit} /></section>
        </div>
        <div className="flex min-w-0 flex-col gap-4 lg:gap-6">
          <section className="panel p-4 sm:p-5">
            <h2 className="!text-lg">Muscles, last 7 days</h2>
            {top.length ? (
              <>
                <div className="mt-3 flex items-center gap-3 min-[360px]:gap-4 sm:gap-6">
                  <BodyMap levels={toLevels(byMuscle)} className="h-28 shrink-0 min-[360px]:h-36 sm:h-48" />
                  <ul className="flex min-w-0 flex-1 flex-col gap-2 text-sm">
                    {top.map(([m, n]) => (
                      <li key={m}><span className="flex justify-between gap-2"><span>{m}</span><span className="shrink-0 tabular-nums text-muted">{n} {n === 1 ? "set" : "sets"}</span></span>
                        <span className="mt-1 block h-1.5 rounded-full bg-raised"><span className="block h-full rounded-full bg-[var(--mark)]" style={{ width: `${(n / top[0][1]) * 100}%` }} /></span></li>
                    ))}
                  </ul>
                </div>
                <p className="mt-3 text-sm text-muted">An assisting muscle counts as half a set.</p>
              </>
            ) : <p className="mt-1 text-muted">Finish a workout and the muscles you trained light up here.</p>}
          </section>
          <section className="panel p-4 sm:p-5">
            <h2 className="!text-lg">All time</h2>
            <dl className="mt-3 flex justify-between gap-1">
              {tiles.map(([value, unit, label]) => (
                <div key={label} className="flex min-w-0 flex-col gap-1"><dd className="figure order-first flex h-5 items-baseline text-xl">{value}{unit && <span className="ml-0.5 text-sm font-normal leading-none text-muted">{unit}</span>}</dd><dt className="whitespace-nowrap text-sm text-muted max-[359px]:text-[13px]">{label}</dt></div>
              ))}
            </dl>
            {last30 > 0 && <p className="mt-3 text-sm text-muted">{(last30 / (30 / 7)).toFixed(1)} workouts a week over the last 30 days</p>}
            {next && <div className="mt-3 border-t border-line pt-3"><p className="flex justify-between"><span>Next: {next === 1 ? "first workout" : `${next} workouts`}</span><span className="tabular-nums text-muted">{history.length} of {next}</span></p>
              <span className="mt-2 block h-1.5 rounded-full bg-raised"><span className="block h-full rounded-full bg-ink" style={{ width: `${(history.length / next) * 100}%` }} /></span></div>}
            {earned.length > 0 && <ul aria-label="Milestones" className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
              {earned.slice(-3).reverse().map((n) => (
                <li key={n} className="flex flex-col items-center"><span className="mb-1.5 grid size-9 place-items-center rounded-full bg-gold text-bg"><Icon name="trophy" className="size-5" /></span>
                  <span className="font-medium leading-tight">{n === 1 ? "First workout" : `${n} workouts`}</span><span className="text-muted">{formatDate(history[history.length - n].startedAt, tz)}</span></li>
              ))}
            </ul>}
          </section>
          <section className="panel overflow-hidden pb-1.5">
            <div className="flex items-center justify-between pl-4 pr-2 pt-1 sm:pl-5"><h2 className="!text-lg">Recent workouts</h2><Link href="/history" className="flex min-h-11 items-center px-2 text-sm font-semibold text-link">See all</Link></div>
            {!history.length && <p className="px-4 pb-3 text-muted sm:px-5">No finished workouts yet. <Link className="link" href="/today">Start one</Link>.</p>}
            <ul>
              {history.slice(0, 3).map((w) => (
                <li key={w.id}><Link href={`/workout/${w.id}`} className="flex min-h-14 items-center gap-3 px-4 py-1.5 leading-snug transition hover:bg-raised sm:px-5">
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium">{w.name}</span><span className="block text-sm text-muted">{[formatDuration(w.startedAt, w.finishedAt), `${w.sets} ${w.sets === 1 ? "set" : "sets"}`, ...(w.volume ? [formatVolume(w.volume, user.unit)] : [])].join(", ")}</span></span>
                  <span className="shrink-0 text-sm text-muted">{formatDate(w.startedAt, tz)}</span><Icon name="next" className="size-4 shrink-0 text-muted" />
                </Link></li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}
