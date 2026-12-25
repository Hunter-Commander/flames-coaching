import Link from "next/link";
import { notFound } from "next/navigation";
import { BodyMap } from "@/components/body-map";
import { Icon } from "@/components/icon";
import { Submit } from "@/components/submit";
import { WorkoutLogger } from "@/components/workout-logger";
import { deleteWorkout } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { getExercise, summaryOf } from "@/lib/exercises";
import { formatDate, getBests, getLastSets, getPlan, getTimeZone, getWorkout } from "@/lib/queries";
import { isRecord, muscleSets, toLevels } from "@/lib/stats";
import { estimateMax, formatDuration, formatVolume, formatWeight } from "@/lib/units";

export const metadata = { title: "Workout" };

export default async function WorkoutPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const w = await getWorkout(user.id, (await params).id);
  if (!w) notFound();

  const groups: { slug: string; sets: typeof w.sets }[] = [];
  for (const s of w.sets) {
    const g = groups[groups.length - 1];
    if (g && g.sets[0].exercisePosition === s.exercisePosition) g.sets.push(s);
    else groups.push({ slug: s.slug, sets: [s] });
  }

  const slugs = [...new Set(groups.map((g) => g.slug))];
  if (!w.finishedAt) {
    const [last, bests, plan] = await Promise.all([
      getLastSets(user.id, slugs), getBests(user.id, slugs), w.planId ? getPlan(user.id, w.planId) : undefined,
    ]);
    return (
      <>
        <WorkoutLogger key={w.id} id={w.id} name={w.name} startedAt={w.startedAt.getTime()} unit={user.unit}
          initial={groups.map((g) => ({
            exercise: summaryOf(g.slug), last: last[g.slug] ?? [], best: bests[g.slug],
            target: plan?.exercises.find((e) => e.slug === g.slug)?.reps,
            sets: g.sets.map(({ weight, reps, restSeconds, done }) => ({ weight, reps, restSeconds, done })),
          }))} />
        <form action={deleteWorkout.bind(null, w.id)} className="text-center">
          <Submit className="btn-text !text-danger" confirm={{ title: "Discard this workout?", text: "The sets you logged in it will be deleted.", action: "Discard workout" }}>Discard workout</Submit>
        </form>
      </>
    );
  }

  const [bests, tz] = await Promise.all([getBests(user.id, slugs, w.startedAt), getTimeZone()]);
  const volume = w.sets.reduce((n, s) => n + s.weight * s.reps, 0);
  const records = groups.flatMap((g) => {
    const top = g.sets.filter((s) => isRecord(s, bests[g.slug])).sort((a, b) => estimateMax(b.weight, b.reps) - estimateMax(a.weight, a.reps) || b.reps - a.reps)[0];
    return top ? [{ slug: g.slug, set: top }] : [];
  });
  const levels = toLevels(muscleSets(groups.map((g) => {
    const e = getExercise(g.slug);
    return { muscles: e?.muscles ?? [], secondary: e?.secondary ?? [], sets: g.sets.length };
  })));
  const label = (s: { weight: number; reps: number }) => (s.weight > 0 ? `${formatWeight(s.weight, user.unit)} × ${s.reps}` : `${s.reps} reps`);
  return (
    <>
      <section className="hero p-6 sm:p-8">
        <p className="font-medium">{formatDate(w.startedAt, tz, true)}</p>
        <h1 className="mt-1">{w.name}</h1>
        <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-4">
          {[["Time", formatDuration(w.startedAt, w.finishedAt)], ["Sets", String(w.sets.length)],
            ...(volume ? [["Lifted", formatVolume(volume, user.unit)]] : [])].map(([term, value]) => (
            <div key={term}><dt className="text-sm">{term}</dt><dd className="figure mt-1 text-4xl sm:text-5xl">{value}</dd></div>
          ))}
        </dl>
      </section>
      {records.length > 0 && (
        <section className="rounded-2xl bg-gold p-5 text-bg sm:p-6">
          <h2 className="flex items-center gap-2"><Icon name="trophy" />{records.length === 1 ? "New personal best" : `${records.length} new personal bests`}</h2>
          <ul className="mt-3 flex flex-col gap-2">
            {records.map((r) => <li key={r.slug} className="flex justify-between gap-4 font-medium"><span>{summaryOf(r.slug).name}</span><span className="shrink-0 tabular-nums">{label(r.set)}</span></li>)}
          </ul>
        </section>
      )}
      <section className="panel p-5 sm:p-6"><h2>Muscles worked</h2><BodyMap levels={levels} className="mx-auto mt-4 h-60 w-full" /></section>
      <ul className="panel divide-y divide-line">
        {groups.map((g, i) => (
          <li key={i} className="p-5">
            <Link href={`/exercises/${g.slug}`} className="text-lg font-semibold hover:underline">{summaryOf(g.slug).name}</Link>
            <ol className="mt-3 flex flex-wrap gap-2 tabular-nums">{g.sets.map((s) => <li key={s.id} className="rounded-lg bg-raised px-3 py-1.5">{label(s)}</li>)}</ol>
          </li>
        ))}
      </ul>
      <form action={deleteWorkout.bind(null, w.id)} className="text-center">
        <Submit className="btn-text !text-danger" confirm={{ title: "Delete this workout?", text: "It will be removed from your history and charts. This can't be undone.", action: "Delete workout" }}>Delete workout</Submit>
      </form>
    </>
  );
}
