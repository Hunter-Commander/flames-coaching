import Link from "next/link";
import { notFound } from "next/navigation";
import { Submit } from "@/components/submit";
import { WorkoutLogger } from "@/components/workout-logger";
import { deleteWorkout } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { summaryOf } from "@/lib/exercises";
import { formatDate, getLastSets, getTimeZone, getWorkout } from "@/lib/queries";
import { formatDuration, formatVolume, formatWeight } from "@/lib/units";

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

  if (!w.finishedAt) {
    const last = await getLastSets(user.id, [...new Set(groups.map((g) => g.slug))]);
    return (
      <>
        <WorkoutLogger key={w.id} id={w.id} name={w.name} startedAt={w.startedAt.getTime()} unit={user.unit}
          initial={groups.map((g) => ({
            exercise: summaryOf(g.slug), last: last[g.slug] ?? [],
            sets: g.sets.map(({ weight, reps, restSeconds, done }) => ({ weight, reps, restSeconds, done })),
          }))} />
        <form action={deleteWorkout.bind(null, w.id)}>
          <Submit className="btn-text !px-0 !text-danger" confirm="Discard this workout? The sets you logged will be deleted.">Discard workout</Submit>
        </form>
      </>
    );
  }

  const volume = w.sets.reduce((n, s) => n + s.weight * s.reps, 0);
  return (
    <>
      <div className="flex flex-col gap-2">
        <Link href="/history" className="text-muted hover:underline">History</Link>
        <h1>{w.name}</h1>
        <p className="text-muted">{formatDate(w.startedAt, await getTimeZone(), true)}</p>
      </div>
      <dl className="flex flex-wrap gap-x-12 gap-y-4">
        {[["Time", formatDuration(w.startedAt, w.finishedAt)], ["Sets", String(w.sets.length)],
          ...(volume ? [["Lifted", formatVolume(volume, user.unit)]] : [])].map(([term, value]) => (
          <div key={term}><dt className="text-sm text-muted">{term}</dt><dd className="font-display text-3xl font-semibold tabular-nums">{value}</dd></div>
        ))}
      </dl>
      <ul className="panel divide-y divide-line">
        {groups.map((g, i) => (
          <li key={i} className="p-5">
            <Link href={`/exercises/${g.slug}`} className="font-medium hover:underline">{summaryOf(g.slug).name}</Link>
            <ol className="mt-2 flex flex-wrap gap-x-6 gap-y-1 tabular-nums text-muted">
              {g.sets.map((s) => <li key={s.id}>{s.weight > 0 ? `${formatWeight(s.weight, user.unit)} × ${s.reps}` : `${s.reps} reps`}</li>)}
            </ol>
          </li>
        ))}
      </ul>
      <form action={deleteWorkout.bind(null, w.id)}>
        <Submit className="btn-text !px-0 !text-danger" confirm="Delete this workout? This can't be undone.">Delete workout</Submit>
      </form>
    </>
  );
}
