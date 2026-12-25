import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { BodyMap } from "@/components/body-map";
import { WorkoutSwitch } from "@/components/coach-buttons";
import { Icon } from "@/components/icon";
import { Comments, LikeButton } from "@/components/reactions";
import { SetTag } from "@/components/set-tag";
import { Stat } from "@/components/stat";
import { Thumb } from "@/components/thumb";
import { Submit } from "@/components/submit";
import { WorkoutLogger } from "@/components/workout-logger";
import { deleteWorkout } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { getExercise, summaryOf } from "@/lib/exercises";
import { getClient, getClientWorkout, getMyCoach, getReactions } from "@/lib/coach-queries";
import { timeAgo } from "@/lib/coaching";
import { formatDate, getActiveRun, getBests, getLastSets, getNotes, getPlan, getTimeZone, getWorkout } from "@/lib/queries";
import { getProgram, itemsFor } from "@/lib/programs";
import { isRecord, muscleSets, toLevels } from "@/lib/stats";
import { estimateMax, formatDuration, formatVolume, formatWeight } from "@/lib/units";

export const metadata = { title: "Workout" };

export default async function WorkoutPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const id = (await params).id;
  const own = await getWorkout(user.id, id), shared = own ? undefined : await getClientWorkout(user.id, id);
  const w = own ?? shared;
  if (!w) notFound();

  const groups: { slug: string; sets: typeof w.sets }[] = [];
  for (const s of w.sets) {
    const g = groups[groups.length - 1];
    if (g && g.sets[0].exercisePosition === s.exercisePosition) g.sets.push(s);
    else groups.push({ slug: s.slug, sets: [s] });
  }

  const slugs = [...new Set(groups.map((g) => g.slug))];
  if (own && !own.finishedAt) {
    const [last, bests, plan, notes] = await Promise.all([
      getLastSets(user.id, slugs), getBests(user.id, slugs), w.planId ? getPlan(user.id, w.planId) : undefined, getNotes(user.id, slugs),
    ]);
    const run = w.runId && w.programWeek && w.programDay ? await getActiveRun(user.id) : null;
    const program = run && run.id === w.runId ? getProgram(run.programId) : undefined;
    const targets = program ? itemsFor(program, w.programWeek!, w.programDay!) : plan?.exercises;
    return (
      <>
        <WorkoutLogger key={w.id} id={w.id} name={w.name} startedAt={w.startedAt.getTime()} unit={user.unit}
          initial={groups.map((g) => ({
            exercise: summaryOf(g.slug), last: last[g.slug] ?? [], best: bests[g.slug],
            note: notes[g.slug] ?? "", target: targets?.find((e) => e.slug === g.slug)?.reps,
            sets: g.sets.map(({ weight, reps, restSeconds, done, kind }) => ({ weight, reps, restSeconds, done, kind })),
          }))} />
      </>
    );
  }

  const owner = shared?.owner ?? { id: user.id, name: user.name }, finishedAt = w.finishedAt!;
  const client = shared && await getClient(user.id, owner.id);
  const [bests, tz, reactions, coach] = await Promise.all([
    getBests(owner.id, slugs, w.startedAt), getTimeZone(), getReactions(w.id, client && { me: user.id, since: client.since }), own ? getMyCoach(user.id) : undefined,
  ]);
  const canPost = !!shared || !!coach;
  const hint = shared ? `Only you and ${owner.name} can see comments.` : coach ? `Only you and ${coach.name} can see new comments.` : "Only you can see these comments now.";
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
  const label = (s: { weight: number; reps: number }) => (s.weight > 0 ? `${formatWeight(s.weight, user.unit)} × ${s.reps}` : `${s.reps} reps`);
  return (
    <>
      <section className="stage p-5 sm:p-8">
        {shared && <Link href={`/coach/clients/${owner.id}`} className="mb-5 flex items-center gap-3 font-semibold hover:underline"><Avatar name={owner.name} /><span className="min-w-0 break-words">{owner.name}</span></Link>}
        <div className="flex flex-col gap-4 sm:flex-row-reverse sm:items-end sm:justify-between">
          <BodyMap levels={levels} className="h-52 shrink-0 sm:h-72" />
          <div className="min-w-0"><p className="text-muted">{formatDate(w.startedAt, tz, true)}{w.programWeek && `, week ${w.programWeek} day ${w.programDay}`}</p>
            <h1 className="poster mt-1 break-words !text-6xl sm:!text-7xl">{w.name}</h1></div>
        </div>
        <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3">
          {[["Time", formatDuration(w.startedAt, finishedAt)], ["Volume", formatVolume(volume, user.unit)], ["Sets", String(work.length)]].map(([term, value]) => (
            <div key={term}><dt className="text-sm text-muted">{term}</dt><dd className="mt-0.5"><Stat className="text-4xl">{value}</Stat></dd></div>
          ))}
        </dl>
        {shared && <div className="-mx-3 mt-3 -mb-2 flex flex-wrap items-center gap-1"><LikeButton id={w.id} name={w.name} liked={reactions.likes.length > 0} /></div>}
        {own && reactions.likes.length > 0 && <p className="mt-4 flex items-center gap-2 text-muted"><Icon name="heart" className="size-5 text-ink" filled />{reactions.likes.map((p) => p.name).join(" and ")} liked this</p>}
      </section>
      {records.length > 0 && (
        <section className="rounded-2xl bg-gold p-5 text-bg sm:p-6">
          <h2 className="flex items-center gap-2"><Icon name="trophy" />{records.length === 1 ? "New personal best" : `${records.length} new personal bests`}</h2>
          <ul className="mt-3 flex flex-col gap-2">
            {records.map((r) => <li key={r.slug} className="flex items-center justify-between gap-4 font-medium"><span>{summaryOf(r.slug).name}</span><span className="figure shrink-0 text-2xl">{label(r.set)}</span></li>)}
          </ul>
        </section>
      )}
      <ul className="grid gap-3 md:grid-cols-2">
        {groups.map((g, i) => (
          <li key={i} className="panel p-5">
            <Link href={`/exercises/${g.slug}`} className="flex items-center gap-3 text-lg font-semibold hover:underline"><Thumb exercise={summaryOf(g.slug)} />{summaryOf(g.slug).name}</Link>
            <ol className="mt-4 flex flex-col gap-2 tabular-nums">
              {g.sets.map((s, n) => <li key={s.id} className="flex gap-4"><SetTag kind={s.kind} n={g.sets.slice(0, n + 1).filter((x) => x.kind === "work").length} /><span>{label(s)}</span></li>)}
            </ol>
          </li>
        ))}
      </ul>
      {(canPost || reactions.comments.length > 0) && (
        <section id="comments" aria-label="Comments" className="panel scroll-mt-4 p-5 sm:p-6">
          <h2 className="mb-4">Comments</h2>
          <Comments id={w.id} canPost={canPost} hint={hint}
            comments={reactions.comments.map((c) => ({ id: c.id, person: c.person, text: c.text, when: timeAgo(c.createdAt, tz), canDelete: !!own || c.person.id === user.id }))} />
        </section>
      )}
      {own && coach && <section className="panel p-5 sm:p-6"><WorkoutSwitch id={w.id} on={!own.hidden} /></section>}
      {own && <form action={deleteWorkout.bind(null, w.id)} className="text-center">
        <Submit className="btn-text !text-danger" confirm={{ title: "Delete this workout?", text: "It will be removed from your history and charts. This can't be undone.", action: "Delete workout" }}>Delete workout</Submit>
      </form>}
    </>
  );
}
