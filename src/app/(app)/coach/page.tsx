import Link from "next/link";
import { redirect } from "next/navigation";
import { ActivityList, NewDot } from "@/components/activity-list";
import { Avatar } from "@/components/avatar";
import { FoodSwitch, LeaveCoach, MarkSeen, PasteLink, WeightSwitch } from "@/components/coach-buttons";
import { CoachTabs } from "@/components/coach-tabs";
import { MacroLine } from "@/components/food-fields";
import { Submit } from "@/components/submit";
import { startWorkout } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { startCoaching } from "@/lib/coach-actions";
import { getFeedback, getMyCoach, getProfile } from "@/lib/coach-queries";
import { summaryOf } from "@/lib/exercises";
import { getTargets } from "@/lib/food-queries";
import { formatDate, getActiveWorkout, getPlanDates, getPlans, getTimeZone } from "@/lib/queries";

export const metadata = { title: "Coach" };

export default async function Coach() {
  const user = await requireUser();
  const [coach, profile] = await Promise.all([getMyCoach(user.id), getProfile(user.id)]);
  if (!coach) {
    if (profile.coaching) redirect("/coach/clients");
    return (
      <>
        <h1>Coach</h1>
        <div className="grid gap-3 md:grid-cols-2">
          <section className="panel flex flex-col gap-4 p-5 sm:p-6">
            <div><h2>I have a coach</h2><p className="mt-1 text-muted">Open the invite link they sent you. They can then send you routines and comment on your workouts.</p></div>
            <div className="mt-auto"><PasteLink /></div>
          </section>
          <section className="panel flex flex-col gap-4 p-5 sm:p-6">
            <div><h2>I coach people</h2><p className="mt-1 text-muted">Invite clients, see how their training is going, and send them routines.</p></div>
            <form action={startCoaching} className="mt-auto"><Submit className="btn-light w-full">Start coaching</Submit></form>
          </section>
        </div>
      </>
    );
  }
  const [plans, active, dates, feedback, target, tz] = await Promise.all([getPlans(user.id), getActiveWorkout(user.id), getPlanDates(user.id), getFeedback(user.id, profile.seenAt), getTargets(user.id), getTimeZone()]);
  const routines = plans.filter((p) => p.coachId === coach.id);
  return (
    <>
      <h1>Coach</h1>
      {profile.coaching && <CoachTabs on="coach" />}
      <section aria-label="Your coach" className="panel flex items-center gap-4 p-5"><Avatar name={coach.name} className="size-14 text-xl" /><div className="min-w-0"><h2 className="break-words">{coach.name}</h2><p className="text-muted">Your coach since {formatDate(coach.since, tz, true)}</p></div></section>
      <section aria-label="Routines from your coach" className="flex flex-col gap-3">
        <h2>Routines from {coach.name}</h2>
        {!routines.length && <p className="panel p-5 text-muted">Nothing yet. Routines {coach.name} sends you show up here and in your Workout tab.</p>}
        <ul className="grid gap-3 md:grid-cols-2">
          {routines.map((p) => (
            <li key={p.id} className="panel flex flex-col gap-3 p-5">
              <div className="flex items-center justify-between gap-3"><h3 className="text-lg">{p.name}</h3>{p.sentAt && p.sentAt > profile.seenAt && <NewDot />}</div>
              {p.coachNote && <p className="whitespace-pre-line break-words rounded-xl bg-raised px-4 py-3">{p.coachNote}</p>}
              <p className="line-clamp-2 flex-1 text-muted">{p.exercises.map((e) => summaryOf(e.slug).name).join(", ")}</p>
              <p className="text-sm text-muted">{dates[p.id] ? `Last done ${formatDate(dates[p.id], tz)}` : "Not done yet"}</p>
              {!active && <form action={startWorkout.bind(null, p.id)}><Submit className="btn-blue w-full">Start routine</Submit></form>}
            </li>
          ))}
        </ul>
      </section>
      {target?.coachId === coach.id && (
        <section aria-label="Targets from your coach" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3"><h2>Daily targets from {coach.name}</h2>{target.setAt && target.setAt > profile.seenAt && <NewDot />}</div>
          <div className="panel flex flex-col gap-4 p-5"><MacroLine macros={target} /><Link href="/food" className="btn-quiet">Open food log</Link></div>
        </section>
      )}
      <section aria-label="Feedback" className="flex flex-col gap-3">
        <h2>Feedback</h2>
        {feedback.length ? <ActivityList items={feedback} timeZone={tz} /> : <p className="panel p-5 text-muted">Comments and likes on your workouts from the last two weeks show up here.</p>}
      </section>
      <section aria-label="What your coach sees" className="panel flex flex-col gap-5 p-5 sm:p-6">
        <div><h2>What {coach.name} sees</h2><p className="mt-1 text-muted">Your finished workouts, including past ones. To keep one private, open it and turn off “Show to my coach”. Exercise notes are never shared.</p></div>
        <FoodSwitch on={coach.shareFood} />
        <WeightSwitch on={coach.shareWeight} />
      </section>
      <LeaveCoach name={coach.name} />
      {!profile.coaching && <form action={startCoaching} className="text-center"><p className="text-muted">Do you coach people too?</p><Submit className="btn-text">Start coaching</Submit></form>}
      <MarkSeen list="coach" />
    </>
  );
}
