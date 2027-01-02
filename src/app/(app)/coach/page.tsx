import Link from "next/link";
import { ActivityList, NewDot } from "@/components/activity-list";
import { Avatar } from "@/components/avatar";
import { DetailsSwitch, FoodSwitch, LeaveCoach, MarkSeen, PasteLink, WeightSwitch } from "@/components/coach-buttons";
import { Icon } from "@/components/icon";
import { MacroLine } from "@/components/food-fields";
import { ScheduleLine } from "@/components/schedule-line";
import { Submit } from "@/components/submit";
import { startWorkout } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { getCheckIns } from "@/lib/check-in-queries";
import { getFeedback, getMyCoach, getProfile } from "@/lib/coach-queries";
import { exerciseNames } from "@/lib/exercises";
import { getTargets } from "@/lib/food-queries";
import { getIntake } from "@/lib/intake-queries";
import { dayKey, formatDate, getActiveWorkout, getPlanDates, getPlans, getPlanTimes, getTimeZone } from "@/lib/queries";
import { isPlanned, scheduleOf, shortDay } from "@/lib/schedule";
import { addDays } from "@/lib/stats";

export const metadata = { title: "Coach" };

export default async function Coach() {
  const user = await requireUser();
  const [coach, profile] = await Promise.all([getMyCoach(user.id), getProfile(user.id)]);
  if (!coach) {
    return (
      <>
        <h1>Coach</h1>
        <section className="panel flex max-w-xl flex-col gap-4 p-edge">
          <div><h2>Add your coach</h2><p className="mt-1 text-muted">Open the invite link they sent you. They can then send you routines and comment on your workouts.</p></div>
          <PasteLink />
        </section>
      </>
    );
  }
  const [plans, active, dates, feedback, target, tz, { details }, checkIns] = await Promise.all([getPlans(user.id), getActiveWorkout(user.id), getPlanDates(user.id), getFeedback(user.id, profile.seenAt), getTargets(user.id), getTimeZone(), getIntake(user.id), getCheckIns(user.id, 8)]);
  const answered = checkIns.find((c) => c.sentTo === coach.id && c.answeredAt);
  const routines = plans.filter((p) => p.coachId === coach.id), times = await getPlanTimes(user.id, routines.map((p) => p.id));
  const today = dayKey(new Date(), tz), trained = (id: string) => (times[id] ?? []).map((t) => dayKey(t, tz));
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((day) => ({ day, plans: routines.filter((p) => { const s = scheduleOf(p); return s && isPlanned(s, day); }) }));
  return (
    <>
      <h1>Coach</h1>
      <section aria-label="Your coach" className="stage flex items-center gap-4 p-edge"><Avatar name={coach.name} image={coach.image} className="size-14 bg-raised text-xl" /><div className="min-w-0"><h2 className="poster break-words !text-4xl">{coach.name}</h2><p className="mt-1 text-sm text-muted">Your coach since {formatDate(coach.since, tz, true)}</p></div></section>
      {answered && (
        <section aria-label="Check-in answer" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3"><h2>Your check-in, {shortDay(answered.day)}</h2>{answered.answeredAt! > profile.seenAt && <NewDot />}</div>
          <div className="panel flex flex-col gap-4 p-edge">
            <p className="whitespace-pre-line break-words">{answered.reply || (answered.decision === "took" ? "Changed your calories. The new targets are below." : "Looked at it and kept your calories as they are.")}</p>
            <Link href="/check-in" className="btn-quiet">Open check-ins</Link></div>
        </section>
      )}
      {week.some((d) => d.plans.length) && (
        <section aria-label="Next 7 days" className="flex flex-col gap-3">
          <h2>Next 7 days</h2>
          <ol className="panel divide-y divide-line">
            {week.filter((d, i) => !i || d.plans.length).map(({ day, plans: list }) => { const i = day === today ? 0 : 1; return (
              <li key={day} className="flex items-baseline gap-3 px-edge py-3.5"><span className={`w-24 shrink-0 ${i ? "text-muted" : "font-semibold"}`}>{i ? new Date(`${day}T12:00:00Z`).toLocaleDateString("en", { weekday: "long", timeZone: "UTC" }) : "Today"}</span>
                {list.length ? <span className="flex min-w-0 flex-1 items-baseline justify-between gap-3 font-medium"><span className="min-w-0 break-words">{list.map((p) => p.name).join(", ")}</span>{!i && list.every((p) => trained(p.id).includes(today)) && <span className="shrink-0 text-done">Done</span>}</span> : <span className="text-muted">Nothing planned</span>}</li>
            ); })}
          </ol>
        </section>
      )}
      <section aria-label="Routines from your coach" className="flex flex-col gap-3">
        <h2>Routines from {coach.name}</h2>
        {!routines.length && <p className="panel p-edge text-muted">Nothing yet. Routines {coach.name} sends you show up here and in your Workout tab.</p>}
        <ul className="grid gap-3 md:grid-cols-2">
          {routines.map((p) => (
            <li key={p.id} className="panel flex flex-col gap-3 p-edge">
              <div className="flex items-center justify-between gap-3"><h3>{p.name}</h3>{p.sentAt && p.sentAt > profile.seenAt && <NewDot />}</div>
              {p.coachNote && <p className="whitespace-pre-line break-words border-l-2 border-muted pl-3 text-muted">{p.coachNote}</p>}
              <p className="line-clamp-2 flex-1 text-sm text-muted">{exerciseNames(p.exercises)}</p>
              {scheduleOf(p) && <ScheduleLine schedule={scheduleOf(p)!} trained={trained(p.id)} today={today} />}
              {(dates[p.id] || !scheduleOf(p)) && <p className="text-sm text-muted">{dates[p.id] ? `Last done ${formatDate(dates[p.id], tz)}` : "Not done yet"}</p>}
              {!active && <form action={startWorkout.bind(null, p.id)}><Submit className="btn-quiet !min-h-11 w-full"><Icon name="play" className="size-4 text-link" />Start routine</Submit></form>}
            </li>
          ))}
        </ul>
      </section>
      {target?.coachId === coach.id && (
        <section aria-label="Targets from your coach" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3"><h2>Daily targets from {coach.name}</h2>{target.setAt && target.setAt > profile.seenAt && <NewDot />}</div>
          <div className="panel flex flex-col gap-4 p-edge"><MacroLine macros={target} /><Link href="/food" className="btn-quiet">Open food log</Link></div>
        </section>
      )}
      <section aria-label="Feedback" className="flex flex-col gap-3">
        <h2>Feedback</h2>
        {feedback.length ? <ActivityList items={feedback} timeZone={tz} /> : <p className="panel p-edge text-muted">Comments and likes on your workouts from the last two weeks show up here.</p>}
      </section>
      <section aria-label="What your coach sees" className="panel flex flex-col gap-5 p-edge">
        <div><h2>What {coach.name} sees</h2><p className="mt-1 text-muted">Your finished workouts, including past ones. To keep one private, open it and turn off “Show to my coach”. Exercise notes are never shared. Check-ins go to {coach.name} only when you send them.</p></div>
        {details && <DetailsSwitch on={details.share} />}
        <FoodSwitch on={coach.shareFood} />
        <WeightSwitch on={coach.shareWeight} />
      </section>
      <LeaveCoach name={coach.name} />
      <MarkSeen />
    </>
  );
}
