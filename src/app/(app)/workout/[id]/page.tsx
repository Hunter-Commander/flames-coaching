import { notFound } from "next/navigation";
import { WorkoutSwitch } from "@/components/coach-buttons";
import { Icon } from "@/components/icon";
import { Earned } from "@/components/reward-parts";
import { Comments } from "@/components/reactions";
import { Submit } from "@/components/submit";
import { WorkoutLogger } from "@/components/workout-logger";
import { groupSets, WorkoutReport } from "@/components/workout-report";
import { deleteWorkout } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { getTrained } from "@/lib/check-in-queries";
import { getMyCoach, getReactions } from "@/lib/coach-queries";
import { timeAgo } from "@/lib/coaching";
import { summaryOf } from "@/lib/exercises";
import { targetReps } from "@/lib/plan-sets";
import { getProgram, itemsFor } from "@/lib/programs";
import { earnedBy } from "@/lib/rewards";
import { getActiveRun, getBests, getLastSets, getNotes, getPlan, getTimeZone, getUnits, getWorkout } from "@/lib/queries";

export const metadata = { title: "Workout" };

export default async function WorkoutPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const id = (await params).id;
  const w = await getWorkout(user.id, id);
  if (!w) notFound();

  const groups = groupSets(w.sets);
  const slugs = [...new Set(groups.map((g) => g.slug))];
  if (!w.finishedAt) {
    const [last, bests, plan, notes, units] = await Promise.all([
      getLastSets(user.id, slugs), getBests(user.id, slugs), w.planId ? getPlan(user.id, w.planId) : undefined, getNotes(user.id, slugs), getUnits(user.id),
    ]);
    const run = w.runId && w.programWeek && w.programDay ? await getActiveRun(user.id) : null;
    const program = run && run.id === w.runId ? getProgram(run.programId) : undefined;
    const targets = program ? itemsFor(program, w.programWeek!, w.programDay!) : plan?.exercises;
    const targetOf = (slug: string) => { const e = targets?.find((x) => x.slug === slug); return e && targetReps(e); };
    return (
      <>
        <WorkoutLogger key={w.id} id={w.id} name={w.name} startedAt={w.startedAt.getTime()} unit={user.unit} units={units}
          initial={groups.map((g) => ({
            exercise: summaryOf(g.slug), linked: g.sets[0].linked, last: last[g.slug] ?? [], best: bests[g.slug],
            note: notes[g.slug] ?? "", target: targetOf(g.slug),
            sets: g.sets.map(({ weight, reps, restSeconds, done, kind }) => ({ weight, reps, restSeconds, done, kind })),
          }))} />
      </>
    );
  }

  const tz = await getTimeZone();
  const [reactions, coach, units, trained] = await Promise.all([getReactions(w.id), getMyCoach(user.id), getUnits(user.id), getTrained(user.id, tz)]);
  const earned = earnedBy(trained, w.id);
  const hint = coach ? `Only you and ${coach.name} can see new comments.` : "Only you can see these comments now.";
  return (
    <>
      <WorkoutReport after={earned && earned.points > 0 && <Earned {...earned} />} linked w={w} unit={user.unit} units={units} foot={reactions.likes.length > 0 && <p className="mt-4 flex items-center gap-2 text-muted"><Icon name="heart" className="size-5 text-ink" filled />{reactions.likes.map((p) => p.name).join(" and ")} liked this</p>} />
      {(coach || reactions.comments.length > 0) && (
        <section id="comments" aria-label="Comments" className="panel scroll-mt-4 p-edge">
          <h2 className="mb-4">Comments</h2>
          <Comments id={w.id} canPost={!!coach} hint={hint}
            comments={reactions.comments.map((c) => ({ id: c.id, person: c.person, text: c.text, when: timeAgo(c.createdAt, tz), canDelete: true }))} />
        </section>
      )}
      {coach && <section className="panel p-edge"><WorkoutSwitch id={w.id} on={!w.hidden} /></section>}
      <form action={deleteWorkout.bind(null, w.id)} className="text-center">
        <Submit className="btn-text !text-danger" confirm={{ title: "Delete this workout?", text: "It will be removed from your history and charts. This can't be undone.", action: "Delete workout" }}>Delete workout</Submit>
      </form>
    </>
  );
}
