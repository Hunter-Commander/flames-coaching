import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { BodyMap } from "@/components/body-map";
import { WorkoutSwitch } from "@/components/friend-buttons";
import { Icon } from "@/components/icon";
import { Comments, CopyWorkout, LikeButton } from "@/components/reactions";
import { SetTag } from "@/components/set-tag";
import { Thumb } from "@/components/thumb";
import { Submit } from "@/components/submit";
import { WorkoutLogger } from "@/components/workout-logger";
import { deleteWorkout } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { getExercise, summaryOf } from "@/lib/exercises";
import { getPeople, getReactions, getVisibleWorkout } from "@/lib/friend-queries";
import { timeAgo, type Person } from "@/lib/friends";
import { formatDate, getActiveRun, getBests, getLastSets, getNotes, getPlan, getTimeZone, getWorkout } from "@/lib/queries";
import { getProgram, itemsFor } from "@/lib/programs";
import { isRecord, muscleSets, toLevels } from "@/lib/stats";
import { estimateMax, formatDuration, formatVolume, formatWeight } from "@/lib/units";

export const metadata = { title: "Workout" };

/** "You, Maya and 3 more" */
function names(people: Person[], me: string) {
  const list = [...people].sort((a, b) => Number(b.id === me) - Number(a.id === me)).map((p) => (p.id === me ? "you" : p.name));
  const shown = list.length > 3 ? [...list.slice(0, 2), `${list.length - 2} more`] : list;
  return shown.length > 1 ? `${shown.slice(0, -1).join(", ")} and ${shown.at(-1)}` : shown[0];
}

export default async function WorkoutPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const id = (await params).id;
  const own = await getWorkout(user.id, id), shared = own ? undefined : await getVisibleWorkout(user.id, id);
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
  const [bests, tz, reactions, people] = await Promise.all([getBests(owner.id, slugs, w.startedAt), getTimeZone(), getReactions(w.id), own ? getPeople(user.id) : null]);
  // People who don't use friends see their own workouts as before.
  const social = !!shared || !!people?.friends.length;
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
      <section className="panel p-5 sm:p-8">
        {shared && <Link href={`/friends?who=${owner.id}`} className="mb-5 flex items-center gap-3 font-semibold hover:underline"><Avatar name={owner.name} /><span className="min-w-0 break-words">{owner.name}</span></Link>}
        <p className="text-muted">{formatDate(w.startedAt, tz, true)}{w.programWeek && `, week ${w.programWeek} day ${w.programDay}`}</p>
        <h1 className="poster mt-2 !text-5xl sm:!text-7xl">{w.name}</h1>
        <dl className="mt-5 grid grid-cols-3 divide-x divide-line rounded-xl bg-raised py-4 text-center">
          {[["Time", formatDuration(w.startedAt, finishedAt)], ["Volume", formatVolume(volume, user.unit)], ["Sets", String(work.length)]].map(([term, value]) => (
            <div key={term}><dd className="figure text-lg sm:text-2xl">{value}</dd><dt className="mt-1 text-sm text-muted">{term}</dt></div>
          ))}
        </dl>
        {social && (
          <div className="-mx-3 mt-3 flex flex-wrap items-center gap-1">
            <LikeButton id={w.id} name={w.name} liked={reactions.likes.some((p) => p.id === user.id)} likes={reactions.likes.length} />
            {reactions.likes.length > 0 && <p className="px-3 text-sm text-muted">Liked by {names(reactions.likes, user.id)}</p>}
          </div>
        )}
      </section>
      {shared && <CopyWorkout id={w.id} />}
      {records.length > 0 && (
        <section className="rounded-2xl bg-gold p-5 text-bg sm:p-6">
          <h2 className="flex items-center gap-2"><Icon name="trophy" />{records.length === 1 ? "New personal best" : `${records.length} new personal bests`}</h2>
          <ul className="mt-3 flex flex-col gap-2">
            {records.map((r) => <li key={r.slug} className="flex justify-between gap-4 font-medium"><span>{summaryOf(r.slug).name}</span><span className="shrink-0 tabular-nums">{label(r.set)}</span></li>)}
          </ul>
        </section>
      )}
      <section className="panel p-5 sm:p-6"><h2>Muscles worked</h2><BodyMap levels={levels} className="mx-auto mt-4 h-60 w-full" /></section>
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
      {social && (
        <section id="comments" aria-label="Comments" className="panel scroll-mt-4 p-5 sm:p-6">
          <h2 className="mb-4">Comments</h2>
          <Comments id={w.id} hint={shared ? `${owner.name} and their friends can see comments.` : "Friends who can see this workout can see comments."}
            comments={reactions.comments.map((c) => ({ id: c.id, person: c.person, text: c.text, when: timeAgo(c.createdAt, tz), canDelete: !!own || c.person.id === user.id }))} />
        </section>
      )}
      {own && social && <section className="panel p-5 sm:p-6"><WorkoutSwitch id={w.id} on={!own.hidden} /></section>}
      {own && <form action={deleteWorkout.bind(null, w.id)} className="text-center">
        <Submit className="btn-text !text-danger" confirm={{ title: "Delete this workout?", text: "It will be removed from your history and charts. This can't be undone.", action: "Delete workout" }}>Delete workout</Submit>
      </form>}
    </>
  );
}
