import Link from "next/link";
import { Barbell, describePlates } from "@/components/barbell";
import { BodyMap } from "@/components/body-map";
import { Icon } from "@/components/icon";
import { Submit } from "@/components/submit";
import { addTemplate, startWorkout } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { getExercise, summaryOf } from "@/lib/exercises";
import { dayKey, formatDate, getActiveWorkout, getHistory, getLastSets, getPlanDates, getPlans, getSetCounts, getTimeZone } from "@/lib/queries";
import { addDays, muscleSets, planMinutes, toLevels, weekStart, weekStreak } from "@/lib/stats";
import { templates } from "@/lib/templates";
import { BAR, formatVolume, fromKg } from "@/lib/units";

export const metadata = { title: "Today" };

export default async function Today() {
  const user = await requireUser();
  const [plans, active, history, planDates, counts, tz] = await Promise.all([
    getPlans(user.id), getActiveWorkout(user.id), getHistory(user.id, { limit: 400 }), getPlanDates(user.id),
    getSetCounts(user.id, new Date(Date.now() - 7 * 864e5)), getTimeZone(),
  ]);
  const today = dayKey(new Date(), tz), monday = weekStart(today);
  const days = history.map((w) => dayKey(w.startedAt, tz));
  const thisWeek = history.filter((_, i) => days[i] >= monday);
  const streak = weekStreak(days, today);
  const volume = thisWeek.reduce((n, w) => n + w.volume, 0);

  // Next up: the plan that has waited longest.
  const queue = [...plans].sort((a, b) => (planDates[a.id]?.getTime() ?? 0) - (planDates[b.id]?.getTime() ?? 0));
  const next = queue[0];
  const last = await getLastSets(user.id, next?.exercises.map((e) => e.slug) ?? []);
  const lift = next?.exercises.map((e) => ({ exercise: summaryOf(e.slug), weight: fromKg(last[e.slug]?.[0]?.weight ?? 0, user.unit) }))
    .find((l) => l.exercise.equipment.includes("Barbell") && l.weight >= BAR[user.unit]);

  const byMuscle = muscleSets(counts.map((c) => {
    const e = getExercise(c.slug);
    return { muscles: e?.muscles ?? [], secondary: e?.secondary ?? [], sets: c.sets };
  }));
  const top = Object.entries(byMuscle).sort((a, b) => b[1] - a[1]).slice(0, 6);

  return (
    <>
      <h1>{formatDate(new Date(), tz)}</h1>

      {active ? (
        <section className="hero flex flex-col gap-5 p-6 sm:p-8">
          <div><p className="font-medium">In progress</p><h2 className="mt-1 !text-4xl sm:!text-5xl">{active.name}</h2></div>
          <Link href={`/workout/${active.id}`} className="btn-light sm:self-start"><Icon name="play" className="size-5" />Continue workout</Link>
        </section>
      ) : next ? (
        <section className="hero flex flex-col gap-5 p-6 sm:p-8">
          <div>
            <p className="font-medium">Next up</p>
            <h2 className="mt-1 !text-4xl sm:!text-5xl">{next.name}</h2>
            <p className="mt-2">{next.exercises.length} {next.exercises.length === 1 ? "exercise" : "exercises"}, about {planMinutes(next.exercises)} min</p>
          </div>
          {lift && (
            <div className="-mx-6 rounded-none bg-[#8f1f15] px-6 py-4 sm:-mx-8 sm:px-8">
              <Barbell total={lift.weight} unit={user.unit} className="mx-auto h-24 w-full sm:h-32" />
              <p className="mt-3 flex flex-wrap justify-between gap-x-4">
                <span className="font-semibold">{lift.exercise.name}, {lift.weight} {user.unit}</span><span>{describePlates(lift.weight, user.unit)}</span>
              </p>
            </div>
          )}
          <form action={startWorkout.bind(null, next.id)}><Submit className="btn-light w-full sm:w-auto"><Icon name="play" className="size-5" />Start workout</Submit></form>
        </section>
      ) : (
        <section className="hero flex flex-col gap-5 p-6 sm:p-8">
          <div><h2 className="!text-4xl">Pick your first plan</h2><p className="mt-2">You can change every exercise later.</p></div>
          <ul className="flex flex-col gap-2">
            {templates.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-4 rounded-2xl bg-[#8f1f15] p-4">
                <span><span className="block text-lg font-semibold">{t.name}</span><span className="text-sm">{t.blurb}</span></span>
                <form action={addTemplate.bind(null, t.id)}><Submit className="btn-light">Add</Submit></form>
              </li>
            ))}
          </ul>
          <Link href="/plans/new" className="font-medium underline underline-offset-4">Or write your own</Link>
        </section>
      )}

      <section className="panel p-5 sm:p-6">
        <div className="flex items-baseline justify-between gap-4">
          <h2>This week</h2>
          {streak > 0 && <p className="text-muted"><strong className="font-semibold text-ink">{streak} {streak === 1 ? "week" : "weeks"}</strong> in a row</p>}
        </div>
        <ol className="mt-4 grid grid-cols-7 gap-1.5 text-center text-sm">
          {Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((day) => {
            const hit = days.includes(day);
            return (
              <li key={day} className="flex flex-col items-center gap-2">
                <span className={day === today ? "font-semibold" : "text-muted"}>{new Date(`${day}T12:00:00Z`).toLocaleDateString("en", { weekday: "short", timeZone: "UTC" })}</span>
                <span className={`grid size-10 place-items-center rounded-full ${hit ? "bg-done text-on-done" : "bg-sunken"} ${day === today ? "outline-2 outline-offset-2 outline-ink" : ""}`}>
                  {hit ? <><Icon name="check" className="size-5" weight={3} /><span className="sr-only">Trained</span></> : <span className="text-muted">{Number(day.slice(8))}</span>}
                </span>
              </li>
            );
          })}
        </ol>
        <dl className="mt-5 grid grid-cols-3 gap-4 border-t border-line pt-4">
          {[["Workouts", thisWeek.length.toLocaleString("en")], ["Sets", thisWeek.reduce((n, w) => n + w.sets, 0).toLocaleString("en")], ["Lifted", formatVolume(volume, user.unit)]].map(([k, v]) => (
            <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="figure mt-1 text-2xl sm:text-4xl">{v}</dd></div>
          ))}
        </dl>
      </section>

      <section className="panel p-5 sm:p-6">
        <h2>Muscles, last 7 days</h2>
        <div className="mt-4 grid items-center gap-6 sm:grid-cols-2">
          <BodyMap levels={toLevels(byMuscle)} className="mx-auto h-64 w-full sm:h-80" />
          {top.length ? (
            <ul className="flex flex-col gap-3">
              {top.map(([m, n]) => (
                <li key={m}>
                  <span className="flex justify-between"><span className="font-medium">{m}</span><span className="tabular-nums text-muted">{n} {n === 1 ? "set" : "sets"}</span></span>
                  <span className="mt-1.5 block h-2 rounded-full bg-sunken"><span className="block h-2 rounded-full bg-[var(--mark)]" style={{ width: `${(n / top[0][1]) * 100}%` }} /></span>
                </li>
              ))}
              <li className="text-sm text-muted">An assisting muscle counts as half a set.</li>
            </ul>
          ) : <p className="text-muted">Finish a workout and the muscles you trained light up here.</p>}
        </div>
      </section>
    </>
  );
}
