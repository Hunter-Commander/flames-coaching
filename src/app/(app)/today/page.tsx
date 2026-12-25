import Link from "next/link";
import { Submit } from "@/components/submit";
import { startWorkout } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { summaryOf } from "@/lib/exercises";
import { dayKey, formatDate, getActiveWorkout, getHistory, getPlans, getTimeZone } from "@/lib/queries";
import { formatVolume } from "@/lib/units";

export const metadata = { title: "Today" };

export default async function Today() {
  const user = await requireUser();
  const [plans, active, recent, tz] = await Promise.all([
    getPlans(user.id), getActiveWorkout(user.id),
    getHistory(user.id, { since: new Date(Date.now() - 8 * 864e5) }), getTimeZone(),
  ]);

  // The calendar week, Monday first, in the person's own time zone.
  const today = dayKey(new Date(), tz);
  const noon = new Date(`${today}T12:00:00Z`);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(noon.getTime() + (i - ((noon.getUTCDay() + 6) % 7)) * 864e5);
    return { key: d.toISOString().slice(0, 10), label: d.toLocaleDateString("en", { weekday: "short", timeZone: "UTC" }) };
  });
  const thisWeek = recent.filter((w) => dayKey(w.startedAt, tz) >= week[0].key);
  const trained = new Set(thisWeek.map((w) => dayKey(w.startedAt, tz)));
  const total = thisWeek.reduce((sum, w) => sum + w.volume, 0);

  return (
    <>
      <h1>{formatDate(new Date(), tz)}</h1>

      {active ? (
        <section className="panel flex flex-wrap items-center justify-between gap-4 border-l-8 border-accent p-5">
          <div><h2>{active.name}</h2><p className="text-muted">In progress. Your sets are saved.</p></div>
          <Link href={`/workout/${active.id}`} className="btn-primary w-full sm:w-auto">Continue workout</Link>
        </section>
      ) : (
        <section className="flex flex-col gap-3">
          <h2>Start a workout</h2>
          {plans.length > 0 ? (
            <ul className="panel divide-y divide-line">
              {plans.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-4 p-4 sm:px-5">
                  <div className="min-w-0">
                    <p className="font-medium">{p.name}</p>
                    <p className="truncate text-sm text-muted">{p.exercises.map((e) => summaryOf(e.slug).name).join(", ")}</p>
                  </div>
                  <form action={startWorkout.bind(null, p.id)}><Submit>Start</Submit></form>
                </li>
              ))}
            </ul>
          ) : (
            <p className="panel p-5">
              You have no plans yet. <Link className="link" href="/plans">Add a ready-made plan or write your own</Link>.
            </p>
          )}
          <form action={startWorkout.bind(null, null)}><Submit className="btn-quiet w-full sm:w-auto">Start without a plan</Submit></form>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2>This week</h2>
        <div className="panel p-4 sm:p-5">
          <ol className="grid grid-cols-7 gap-1.5 text-center text-sm">
            {week.map((d) => (
              <li key={d.key} className="flex flex-col gap-1.5">
                <span className={d.key === today ? "font-semibold" : "text-muted"}>{d.label}</span>
                <span className={`grid h-10 place-items-center rounded-md ${trained.has(d.key) ? "bg-done text-surface" : "bg-sunken"}`}>
                  {trained.has(d.key) ? <span role="img" aria-label="Trained">✓</span> : null}
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-muted">
            {thisWeek.length
              ? `${thisWeek.length} ${thisWeek.length === 1 ? "workout" : "workouts"}, ${thisWeek.reduce((n, w) => n + w.sets, 0)} sets${total ? `, ${formatVolume(total, user.unit)} lifted` : ""}`
              : "No workouts yet this week."}
          </p>
        </div>
      </section>
    </>
  );
}
