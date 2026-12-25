import Link from "next/link";
import { Back } from "@/components/back";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icon";
import { ScheduleLine } from "@/components/schedule-line";
import { Submit } from "@/components/submit";
import { WorkoutHero, WorkoutPreview } from "@/components/workout-preview";
import { startWorkout } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { getMyCoach, getProfile } from "@/lib/coach-queries";
import { isDay } from "@/lib/food";
import { dayKey, getActiveWorkout, getPlan, getPlanTimes, getTimeZone } from "@/lib/queries";
import { scheduleOf, weekdayOf } from "@/lib/schedule";

export const metadata = { title: "View workout" };

export default async function View({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ on?: string }> }) {
  const user = await requireUser(), plan = await getPlan(user.id, (await params).id);
  if (!plan) notFound();
  const { on } = await searchParams;
  const [active, coach, profile, times, tz] = await Promise.all([getActiveWorkout(user.id), getMyCoach(user.id), getProfile(user.id), getPlanTimes(user.id, [plan.id]), getTimeZone()]);
  const from = coach && plan.coachId === coach.id ? coach.name : null, schedule = scheduleOf(plan);
  return (
    <>
      <WorkoutHero back={<Back href={on && isDay(on) ? `/today?split=week&week=${on}&day=${weekdayOf(on)}` : "/today"}>Workout</Back>} name={plan.name} detail={from ? `From ${from}` : undefined} items={plan.exercises}>
        {active ? <Link href={`/workout/${active.id}`} className="btn-primary !min-h-14 text-lg">Continue {active.name}</Link>
          : <form action={startWorkout.bind(null, plan.id)}><Submit className="btn-primary !min-h-14 w-full text-lg"><Icon name="play" className="size-5" />Start workout</Submit></form>}
      </WorkoutHero>
      {from && plan.coachNote && <p className="panel whitespace-pre-line break-words p-edge">{plan.coachNote}</p>}
      {schedule && <div className="panel p-edge"><ScheduleLine schedule={schedule} trained={(times[plan.id] ?? []).map((t) => dayKey(t, tz))} today={dayKey(new Date(), tz)} /></div>}
      <WorkoutPreview items={plan.exercises} />
      <div className="flex flex-col gap-3 sm:flex-row"><Link href={`/plans/${plan.id}`} className="btn-quiet"><Icon name="edit" className="size-5" />Edit</Link>
        {profile.coaching && <Link href={`/coach/assign?routine=${plan.id}`} className="btn-quiet">Assign to clients</Link>}</div>
    </>
  );
}
