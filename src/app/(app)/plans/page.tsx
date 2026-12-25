import Link from "next/link";
import { Back } from "@/components/back";
import { Icon } from "@/components/icon";
import { ScheduleLine } from "@/components/schedule-line";
import { Submit } from "@/components/submit";
import { startWorkout } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { getMyCoach, getProfile } from "@/lib/coach-queries";
import { summaryOf } from "@/lib/exercises";
import { dayKey, formatDate, getActiveWorkout, getPlans, getPlanDates, getPlanTimes, getTimeZone } from "@/lib/queries";
import { plural, scheduleOf } from "@/lib/schedule";
import { planMinutes } from "@/lib/stats";

export const metadata = { title: "Workout builder" };

export default async function Builder() {
  const user = await requireUser();
  const [plans, active, dates, tz, coach, profile] = await Promise.all([getPlans(user.id), getActiveWorkout(user.id), getPlanDates(user.id), getTimeZone(), getMyCoach(user.id), getProfile(user.id)]);
  const times = await getPlanTimes(user.id, plans.filter((p) => scheduleOf(p)).map((p) => p.id)), today = dayKey(new Date(), tz);
  return (
    <>
      <div><Back href="/today">Workout</Back><h1>Workout builder</h1></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Link href="/plans/new" className="btn-primary"><Icon name="plus" className="size-5" />New routine</Link>
        {!active && <form action={startWorkout.bind(null, null)}><Submit className="btn-quiet w-full">Start empty workout</Submit></form>}
      </div>
      <section className="flex flex-col gap-3">
        <h2>Your routines</h2>
        {!plans.length && <p className="panel p-edge text-muted">None yet. Make one, or <Link href="/programs#routines" className="link">copy a ready-made one</Link>.</p>}
        <ul className="grid gap-3 md:grid-cols-2">
          {plans.map((p) => {
            const mine = coach && p.coachId === coach.id, schedule = scheduleOf(p);
            return (
              <li key={p.id} className="panel flex flex-col gap-4 p-edge">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><h3 className="break-words"><Link href={`/plans/${p.id}/view`} className="-my-2.5 inline-block py-2.5 hover:underline">{p.name}</Link></h3>
                    <p className="mt-0.5 text-sm text-muted">{[mine && `From ${coach.name}`, plural(p.exercises.length, "exercise"), `${planMinutes(p.exercises)} min`].filter(Boolean).join(", ")}</p></div>
                  <Link href={`/plans/${p.id}`} aria-label={`Edit ${p.name}`} className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-raised hover:text-ink"><Icon name="edit" className="size-5" /></Link>
                </div>
                {mine && p.coachNote && <p className="whitespace-pre-line break-words border-l-2 border-muted pl-3 text-muted">{p.coachNote}</p>}
                <div className="flex-1">{schedule ? <ScheduleLine schedule={schedule} trained={(times[p.id] ?? []).map((t) => dayKey(t, tz))} today={today} />
                  : <p className="line-clamp-2 text-sm text-muted">{p.exercises.map((e) => summaryOf(e.slug).name).join(", ")}</p>}
                  <p className="mt-1 text-sm text-muted">{dates[p.id] ? `Last done ${formatDate(dates[p.id], tz)}` : "Not done yet"}</p></div>
                {(!active || profile.coaching) && <div className="flex flex-wrap items-center gap-2">
                  {!active && <form className="flex-1" action={startWorkout.bind(null, p.id)}><Submit className="btn-quiet !min-h-11 w-full whitespace-nowrap !px-4"><Icon name="play" className="size-4 text-link" />Start routine</Submit></form>}
                  {profile.coaching && <Link href={`/coach/assign?routine=${p.id}`} className="btn-text !min-h-11 whitespace-nowrap">Assign to clients</Link>}
                </div>}
              </li>
            );
          })}
        </ul>
      </section>
      <section className="flex flex-col gap-3">
        <h2>Ready-made</h2>
        <ul className="panel divide-y divide-line overflow-hidden">
          {[["/programs", "Programs", "Full splits, planned week by week"], ["/programs#routines", "Single routines", "Copy one and edit it as you like"]].map(([href, title, text]) => (
            <li key={href}><Link href={href} className="flex items-center gap-4 px-edge py-4 transition hover:bg-raised sm:px-5"><span className="flex-1"><span className="block font-semibold">{title}</span><span className="text-sm text-muted">{text}</span></span><Icon name="next" className="size-5 text-muted" /></Link></li>
          ))}
        </ul>
      </section>
    </>
  );
}
