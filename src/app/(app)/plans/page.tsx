import Link from "next/link";
import { Icon } from "@/components/icon";
import { ScheduleLine } from "@/components/schedule-line";
import { Submit } from "@/components/submit";
import { startWorkout } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { getMyCoach, getProfile } from "@/lib/coach-queries";
import { summaryOf } from "@/lib/exercises";
import { dayKey, formatDate, getActiveWorkout, getPlans, getPlanDates, getPlanTimes, getTimeZone } from "@/lib/queries";
import { scheduleOf } from "@/lib/schedule";
import { planMinutes } from "@/lib/stats";

export const metadata = { title: "Workout builder" };

export default async function Builder() {
  const user = await requireUser();
  const [plans, active, dates, tz, coach, profile] = await Promise.all([getPlans(user.id), getActiveWorkout(user.id), getPlanDates(user.id), getTimeZone(), getMyCoach(user.id), getProfile(user.id)]);
  const times = await getPlanTimes(user.id, plans.filter((p) => scheduleOf(p)).map((p) => p.id)), today = dayKey(new Date(), tz);
  return (
    <>
      <div><Link href="/progress" className="text-muted hover:underline">Progress</Link><h1>Workout builder</h1></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Link href="/plans/new" className="btn-light"><Icon name="plus" className="size-5" />New routine</Link>
        {!active && <form action={startWorkout.bind(null, null)}><Submit className="btn-quiet w-full">Start empty workout</Submit></form>}
      </div>
      <section className="flex flex-col gap-3">
        <h2>Your routines</h2>
        {!plans.length && <p className="panel p-5 text-muted">None yet. Make one, or <Link href="/programs#routines" className="link">copy a ready-made one</Link>.</p>}
        <ul className="grid gap-3 md:grid-cols-2">
          {plans.map((p) => {
            const mine = coach && p.coachId === coach.id, schedule = scheduleOf(p);
            return (
              <li key={p.id} className="panel flex flex-col gap-3 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">{mine && <p className="text-sm text-muted">From {coach.name}</p>}<h3 className="break-words text-lg"><Link href={`/plans/${p.id}/view`} className="hover:underline">{p.name}</Link></h3></div>
                  <Link href={`/plans/${p.id}`} aria-label={`Edit ${p.name}`} className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-raised hover:text-ink"><Icon name="edit" className="size-5" /></Link>
                </div>
                {mine && p.coachNote && <p className="whitespace-pre-line break-words rounded-xl bg-raised px-4 py-3">{p.coachNote}</p>}
                <p className="line-clamp-2 flex-1 text-muted">{p.exercises.map((e) => summaryOf(e.slug).name).join(", ")}</p>
                {schedule && <ScheduleLine schedule={schedule} trained={(times[p.id] ?? []).map((t) => dayKey(t, tz))} today={today} />}
                <p className="text-sm text-muted">{planMinutes(p.exercises)} min. {dates[p.id] ? `Last done ${formatDate(dates[p.id], tz)}` : "Not done yet"}</p>
                {!active && <form action={startWorkout.bind(null, p.id)}><Submit className="btn-blue w-full">Start routine</Submit></form>}
                {profile.coaching && <Link href={`/coach/assign?routine=${p.id}`} className="btn-quiet !min-h-11">Assign to clients</Link>}
              </li>
            );
          })}
        </ul>
      </section>
      <section className="flex flex-col gap-3">
        <h2>Ready-made</h2>
        <ul className="panel divide-y divide-line overflow-hidden">
          {[["/programs", "Programs", "Full splits, planned week by week"], ["/programs#routines", "Single routines", "Copy one and edit it as you like"]].map(([href, title, text]) => (
            <li key={href}><Link href={href} className="flex items-center gap-4 p-4 transition hover:bg-raised sm:px-5"><span className="flex-1"><span className="block font-semibold">{title}</span><span className="text-sm text-muted">{text}</span></span><Icon name="next" className="size-5 text-muted" /></Link></li>
          ))}
        </ul>
      </section>
    </>
  );
}
