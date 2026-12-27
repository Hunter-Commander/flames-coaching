import Link from "next/link";
import { getExercise, summaryOf } from "@/lib/exercises";
import { groupName, groupsOf } from "@/lib/groups";
import { formatDate, getBests, getTimeZone, type getWorkout } from "@/lib/queries";
import { isRecord, muscleSets, toLevels } from "@/lib/stats";
import { estimateMax, formatDuration, formatVolume, formatWeight, type Unit, type Units } from "@/lib/units";
import { BodyMap } from "./body-map";
import { Icon } from "./icon";
import { SetTag } from "./set-tag";
import { Stat } from "./stat";
import { Thumb } from "./thumb";

type Workout = NonNullable<Awaited<ReturnType<typeof getWorkout>>>;
export function groupSets(sets: Workout["sets"]) {
  const groups: { slug: string; sets: Workout["sets"] }[] = [];
  for (const s of sets) {
    const g = groups[groups.length - 1];
    if (g && g.sets[0].exercisePosition === s.exercisePosition) g.sets.push(s);
    else groups.push({ slug: s.slug, sets: [s] });
  }
  return groups;
}

/** A finished workout, the same for the person who did it and for their coach. */
export async function WorkoutReport({ w, unit, units = {}, top, foot, after, linked = false }: { w: Omit<Workout, "hidden">; unit: Unit; units?: Units; top?: React.ReactNode; foot?: React.ReactNode; after?: React.ReactNode; linked?: boolean }) {
  const groups = groupSets(w.sets), [bests, tz] = await Promise.all([getBests(w.userId, [...new Set(groups.map((g) => g.slug))], w.startedAt), getTimeZone()]);
  const work = w.sets.filter((s) => s.kind !== "warmup");
  const volume = work.reduce((n, s) => n + s.weight * s.reps, 0);
  const records = groups.flatMap((g) => {
    const top = g.sets.filter((s) => s.kind !== "warmup" && isRecord(s, bests[g.slug])).sort((a, b) => estimateMax(b.weight, b.reps) - estimateMax(a.weight, a.reps) || b.reps - a.reps)[0];
    return top ? [{ slug: g.slug, set: top }] : [];
  });
  const levels = toLevels(muscleSets(groups.map((g) => {
    const e = getExercise(g.slug);
    return { muscles: e?.muscles ?? [], secondary: e?.secondary ?? [], sets: g.sets.filter((s) => s.kind !== "warmup").length };
  })));
  const blocks = groupsOf(groups.map((g) => ({ ...g, linked: g.sets[0].linked })));
  const label = (s: { slug: string; weight: number; reps: number }) => (s.weight > 0 ? `${formatWeight(s.weight, units[s.slug] ?? unit)} × ${s.reps}` : `${s.reps} reps`);
  return (
    <>
      <section className="stage p-edge sm:p-8">
        {top}
        <div className="flex flex-col gap-4 sm:flex-row-reverse sm:items-end sm:justify-between">
          <BodyMap levels={levels} className="h-52 shrink-0 sm:h-72" />
          <div className="min-w-0"><p className="text-muted">{formatDate(w.startedAt, tz, true)}{w.programWeek && `, week ${w.programWeek} day ${w.programDay}`}</p>
            <h1 className="poster mt-1 break-words !text-6xl sm:!text-7xl">{w.name}</h1></div>
        </div>
        <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3">
          {[["Time", formatDuration(w.startedAt, w.finishedAt!)], ["Volume", formatVolume(volume, unit)], ["Sets", String(work.length)]].map(([term, value]) => (
            <div key={term}><dt className="text-sm text-muted">{term}</dt><dd className="mt-0.5"><Stat>{value}</Stat></dd></div>
          ))}
        </dl>
        {foot}
      </section>
      {after}
      {records.length > 0 && (
        <section className="rounded-(--corner) bg-gold p-5 text-bg sm:p-6">
          <h2 className="flex items-center gap-2"><Icon name="trophy" />{records.length === 1 ? "New personal best" : `${records.length} new personal bests`}</h2>
          <ul className="mt-3 flex flex-col gap-2">
            {records.map((r) => <li key={r.slug} className="flex items-center justify-between gap-4 font-medium"><span>{summaryOf(r.slug).name}</span><span className="figure shrink-0 text-2xl">{label(r.set)}</span></li>)}
          </ul>
        </section>
      )}
      <ul className="grid gap-3 md:grid-cols-2">
        {blocks.flatMap((block, b) => block.map((g, i) => (
          <li key={`${b}-${i}`} className="panel p-edge">
            {block.length > 1 && <p className="mb-3 flex items-center gap-2 text-sm font-medium text-muted"><Icon name="link" className="size-4" />{groupName(block.length)}, {i + 1} of {block.length}</p>}
            {linked ? <Link href={`/exercises/${g.slug}`} className="flex items-center gap-3 text-lg font-semibold hover:underline"><Thumb exercise={summaryOf(g.slug)} />{summaryOf(g.slug).name}</Link>
              : <h3 className="flex items-center gap-3"><Thumb exercise={summaryOf(g.slug)} />{summaryOf(g.slug).name}</h3>}
            <ol className="mt-4 flex flex-col gap-2 tabular-nums">
              {g.sets.map((s, n) => <li key={s.id} className="flex gap-4"><SetTag kind={s.kind} n={g.sets.slice(0, n + 1).filter((x) => x.kind === "work").length} /><span>{label(s)}</span></li>)}
            </ol>
          </li>
        )))}
      </ul>
    </>
  );
}
