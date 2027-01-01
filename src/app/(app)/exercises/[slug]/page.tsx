import Link from "next/link";
import { Back } from "@/components/back";
import { notFound } from "next/navigation";
import { BodyMap } from "@/components/body-map";
import { Clip } from "@/components/clip";
import { ExerciseRow } from "@/components/exercise-row";
import { MetricChart } from "@/components/metric-chart";
import { Stat } from "@/components/stat";
import { otherUnit, UnitToggle } from "@/components/unit-toggle";
import { setExerciseUnit } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { getExercise, variationsOf } from "@/lib/exercises";
import { formatDate, getExerciseLog, getTimeZone, getUnits } from "@/lib/queries";
import { estimateMax, formatWeight, fromKg } from "@/lib/units";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  return { title: getExercise((await params).slug)?.name ?? "Not found" };
}

export default async function ExercisePage({ params }: Props) {
  const user = await requireUser();
  const e = getExercise((await params).slug);
  if (!e) notFound();
  const [log, tz, units] = await Promise.all([getExerciseLog(user.id, e.slug), getTimeZone(), getUnits(user.id)]);
  const unit = units[e.slug] ?? user.unit;

  const others = variationsOf(e);
  const weighted = log.some((w) => w.sets.some((s) => s.weight > 0));
  const points = log.map((w) => ({
    t: w.date.getTime(), label: formatDate(w.date, tz),
    value: weighted ? fromKg(Math.max(...w.sets.map((s) => estimateMax(s.weight, s.reps))), unit) : Math.max(...w.sets.map((s) => s.reps)),
  }));
  const facts = [
    ["Works", e.muscles], ["Also works", e.secondary], ["Equipment", e.equipment], ["Grip", e.hands], ["Angle or stance", e.angle], ["Level", [e.difficulty]],
  ] as const;
  const line = (pick: (sets: { weight: number; reps: number }[]) => number) => points.map((p, i) => ({ ...p, value: pick(log[i].sets) }));
  const mostReps = { name: "Most reps", unit: "reps", points: line((x) => Math.max(...x.map((v) => v.reps))) };
  const metrics = weighted ? [
    { name: "One-rep max (est.)", unit: unit, points },
    { name: "Heaviest weight", unit: unit, points: line((x) => fromKg(Math.max(...x.map((v) => v.weight)), unit)) },
    { name: "Volume", unit: unit, points: line((x) => Math.round(fromKg(x.reduce((n, v) => n + v.weight * v.reps, 0), unit))) },
    mostReps,
  ] : [mostReps];
  const sets = log.flatMap((w) => w.sets);
  const show = (n: number) => `${Math.round(n).toLocaleString("en")} ${weighted ? unit : "reps"}`;
  const figures = log.length ? [
    [weighted ? "Est. max" : "Best set", show(Math.max(...points.map((p) => p.value)))],
    weighted ? ["Heaviest", formatWeight(Math.max(...sets.map((s) => s.weight)), unit)] : ["Total reps", sets.reduce((n, s) => n + s.reps, 0).toLocaleString("en")],
    ["Workouts", String(log.length)],
  ] : [];

  return (
    <>
      <section className="stage flex flex-col gap-5 p-edge" aria-label={e.name}>
        <div><Back href="/exercises">Exercise library</Back><h1 className={`poster mt-2 break-words ${e.name.length > 28 ? "!text-4xl sm:!text-6xl" : "!text-5xl sm:!text-7xl"}`}>{e.name}</h1></div>
        <div className="grid grid-cols-[9.5rem_1fr] items-center gap-5 sm:grid-cols-[16rem_1fr] sm:gap-8">
          <BodyMap className="w-full" levels={Object.fromEntries([...e.secondary.map((m) => [m, 0.3]), ...e.muscles.map((m) => [m, 1])])} />
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {facts.map(([term, list]) => list.length > 0 && (
              <div key={term}><dt className="text-sm text-muted">{term}</dt><dd className="font-medium first-letter:uppercase">{list.join(", ")}</dd></div>
            ))}
          </dl>
        </div>
      </section>
      {e.video && e.poster && <Clip video={e.video} poster={e.poster} name={e.name} />}
      {e.instructions.length > 0 && (
        <div className={`grid gap-8 ${e.mistakes.length ? "sm:grid-cols-2" : ""}`}>
          <section><h2>How to do it</h2><ol className="mt-3 list-decimal space-y-2 pl-5">{e.instructions.map((s) => <li key={s}>{s}</li>)}</ol></section>
          {e.mistakes.length > 0 && <section><h2>Watch out for</h2><ul className="mt-3 list-disc space-y-2 pl-5">{e.mistakes.map((s) => <li key={s}>{s}</li>)}</ul></section>}
        </div>
      )}
      <section className="flex flex-col gap-3">
        <div className="flex min-h-8 items-center justify-between gap-4"><h2>Your history</h2>{weighted && <form action={setExerciseUnit.bind(null, e.slug, otherUnit(unit))}><UnitToggle unit={unit} exercise={e.name} className="w-20" /></form>}</div>
        {!log.length && <p className="text-muted">You haven&apos;t logged this one yet. Your sets will show up here.</p>}
        {figures.length > 0 && (
          <div className="panel p-edge">
            <dl className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
              {figures.map(([k, v], i) => <div key={k} className="flex flex-col"><dd className="leading-none"><Stat className={i ? "text-3xl" : "text-6xl"}>{v}</Stat></dd><dt className="mt-1 text-sm text-muted">{k}</dt></div>)}
            </dl>
            {points.length > 1 && <figure className="mt-5 border-t border-line pt-5"><MetricChart metrics={metrics} /></figure>}
          </div>
        )}
        {log.length > 0 && (
          <div className="panel overflow-x-auto px-edge">
            <table className="w-full text-left">
              <thead className="text-sm text-muted"><tr>
                <th className="py-3 pr-4 font-normal">Date</th><th className="py-3 pr-4 font-normal">{weighted ? `Sets (${unit} × reps)` : "Reps"}</th>
                <th className="py-3 text-right font-normal">{weighted ? "Est. max" : "Best set"}</th>
              </tr></thead>
              <tbody className="divide-y divide-line border-t border-line">
                {log.map((w, i) => (
                  <tr key={w.id}>
                    <td className="whitespace-nowrap pr-4"><Link className="link inline-flex min-h-11 items-center" href={`/workout/${w.id}`}>{points[i].label}</Link></td>
                    <td className="py-3 pr-4 tabular-nums">{w.sets.map((s) => (weighted ? `${fromKg(s.weight, unit)}\u00a0×\u00a0${s.reps}` : s.reps)).join(", ")}</td>
                    <td className="whitespace-nowrap py-3 text-right tabular-nums">{points[i].value.toLocaleString("en", { maximumFractionDigits: 1 })} {weighted ? unit : "reps"}</td>
                  </tr>
                )).reverse()}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {others.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2>Other grips and angles</h2>
          <ul className="panel grid gap-x-px overflow-hidden sm:grid-cols-2">{others.slice(0, 8).map((x) => <ExerciseRow key={x.slug} exercise={x} />)}</ul>
          {others.length > 8 && <Link className="btn-quiet" href={`/exercises?${new URLSearchParams({ q: e.movement! })}`}>See every {e.movement}</Link>}
        </section>
      )}
    </>
  );
}
