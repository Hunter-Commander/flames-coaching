import Link from "next/link";
import { BodyMap } from "@/components/body-map";
import { BodyWeight } from "@/components/body-weight";
import { Icon } from "@/components/icon";
import { WeeklyBars } from "@/components/weekly-bars";
import { WorkoutCard } from "@/components/workout-card";
import { requireUser } from "@/lib/auth";
import { getExercise } from "@/lib/exercises";
import { dayKey, formatDate, getBodyWeights, getHistory, getSetCounts, getTimeZone, getWorkoutLines } from "@/lib/queries";
import { addDays, muscleSets, toLevels, weekStart, weekStreak } from "@/lib/stats";
import { fromKg } from "@/lib/units";

export const metadata = { title: "Progress" };
const MILESTONES = [1, 5, 10, 25, 50, 100, 200, 365, 500, 1000];

export default async function Progress() {
  const user = await requireUser();
  const [history, counts, weights, tz] = await Promise.all([
    getHistory(user.id, { limit: 5000 }), getSetCounts(user.id, new Date(Date.now() - 7 * 864e5)), getBodyWeights(user.id), getTimeZone(),
  ]);
  const lines = await getWorkoutLines(history.slice(0, 3).map((w) => w.id));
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
    [history.length.toLocaleString("en"), "", "Workouts", `${month} this month`],
    [(last30 / (30 / 7)).toFixed(1), "", "Average a week", "Last 30 days"],
    [hours < 10 ? hours.toFixed(1) : Math.round(hours).toLocaleString("en"), "h", "Time trained", "All workouts"],
    [volume >= 1e6 ? `${(volume / 1e6).toFixed(1)}M` : volume >= 1e4 ? `${Math.round(volume / 1e3)}K` : volume.toLocaleString("en"), user.unit, "Total volume", "All workouts"],
  ];
  const byMuscle = muscleSets(counts.map((c) => { const e = getExercise(c.slug); return { muscles: e?.muscles ?? [], secondary: e?.secondary ?? [], sets: c.sets }; }));
  const top = Object.entries(byMuscle).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const earned = MILESTONES.filter((n) => history.length >= n), next = MILESTONES.find((n) => history.length < n);

  return (
    <>
      <h1>Progress</h1>
      <section className="panel p-5 sm:p-6">
        <div className="flex items-baseline justify-between gap-4"><h2>This week</h2>{streak > 0 && <p className="text-muted"><strong className="font-semibold text-ink">{streak} {streak === 1 ? "week" : "weeks"}</strong> in a row</p>}</div>
        <ol className="mt-4 grid grid-cols-7 text-center text-sm">
          {Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((day) => {
            const hit = days.includes(day);
            return (
              <li key={day} className="flex flex-col items-center gap-2">
                <span className={day === today ? "font-semibold" : "text-muted"}>{new Date(`${day}T12:00:00Z`).toLocaleDateString("en", { weekday: "short", timeZone: "UTC" })}</span>
                <span className={`grid size-9 place-items-center rounded-full tabular-nums ${hit ? "bg-ink text-bg" : day === today ? "border-2 border-ink" : "bg-raised text-muted"}`}>
                  {hit ? <><Icon name="check" className="size-4" weight={3.2} /><span className="sr-only">Trained</span></> : Number(day.slice(8))}
                </span>
              </li>
            );
          })}
        </ol>
      </section>
      <section className="panel p-5 sm:p-6"><WeeklyBars weeks={weeks} unit={user.unit} /></section>
      <section className="flex flex-col gap-3">
        <h2>Lifetime stats</h2>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {tiles.map(([value, unit, label, note]) => (
            <div key={label} className="panel flex flex-col p-4"><dd className="figure order-first text-3xl">{value}{unit && <span className="ml-1 text-base font-normal text-muted">{unit}</span>}</dd><dt className="mt-3 font-medium">{label}</dt><p className="text-sm text-muted">{note}</p></div>
          ))}
        </dl>
      </section>
      <section className="panel p-5 sm:p-6"><BodyWeight entries={weights} unit={user.unit} /></section>
      <section className="panel p-5 sm:p-6">
        <h2>Muscles, last 7 days</h2>
        <div className="mt-4 grid items-center gap-6 sm:grid-cols-2">
          <BodyMap levels={toLevels(byMuscle)} className="mx-auto h-64 w-full sm:h-80" />
          {top.length ? (
            <ul className="flex flex-col gap-3">
              {top.map(([m, n]) => (
                <li key={m}><span className="flex justify-between"><span className="font-medium">{m}</span><span className="tabular-nums text-muted">{n} {n === 1 ? "set" : "sets"}</span></span>
                  <span className="mt-1.5 block h-2 rounded-full bg-raised"><span className="block h-2 rounded-full bg-[var(--mark)]" style={{ width: `${(n / top[0][1]) * 100}%` }} /></span></li>
              ))}
              <li className="text-sm text-muted">An assisting muscle counts as half a set.</li>
            </ul>
          ) : <p className="text-muted">Finish a workout and the muscles you trained light up here.</p>}
        </div>
      </section>
      <section className="flex flex-col gap-3">
        <h2>Milestones</h2>
        <ul className="panel divide-y divide-line">
          {next && <li className="p-4 sm:px-5"><span className="flex justify-between"><span className="font-medium">{next === 1 ? "First workout" : `${next} workouts`}</span><span className="tabular-nums text-muted">{history.length} of {next}</span></span>
            <span className="mt-2 block h-2 rounded-full bg-raised"><span className="block h-2 rounded-full bg-ink" style={{ width: `${(history.length / next) * 100}%` }} /></span></li>}
          {earned.slice(-3).reverse().map((n) => (
            <li key={n} className="flex items-center gap-4 p-4 sm:px-5"><span className="grid size-11 place-items-center rounded-full bg-gold text-bg"><Icon name="trophy" className="size-6" /></span>
              <span><span className="block font-medium">{n === 1 ? "First workout" : `${n} workouts`}</span><span className="text-sm text-muted">{formatDate(history[history.length - n].startedAt, tz, true)}</span></span></li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between"><h2>Recent workouts</h2><Link href="/history" className="text-link">See all</Link></div>
        {!history.length && <p className="panel p-5 text-muted">No finished workouts yet. <Link className="link" href="/today">Start one</Link>.</p>}
        {history.slice(0, 3).map((w) => <WorkoutCard key={w.id} workout={w} lines={lines[w.id] ?? []} unit={user.unit} date={formatDate(w.startedAt, tz)} />)}
      </section>
    </>
  );
}
