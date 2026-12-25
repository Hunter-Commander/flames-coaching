import Link from "next/link";
import { Back } from "@/components/back";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icon";
import { Submit } from "@/components/submit";
import { WorkoutHero, WorkoutPreview } from "@/components/workout-preview";
import { startProgramDayAt } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { getProgram, itemsFor, phaseOf } from "@/lib/programs";
import { getActiveRun, getActiveWorkout, getUnits } from "@/lib/queries";

export const metadata = { title: "View workout" };

export default async function ProgramDay({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ week?: string; day?: string }> }) {
  const user = await requireUser(), p = getProgram((await params).id), q = await searchParams;
  const week = Number(q.week), day = Number(q.day);
  if (!p || !Number.isInteger(week) || week < 1 || week > p.weeks || !p.days[day - 1]) notFound();
  const [run, active, units] = await Promise.all([getActiveRun(user.id), getActiveWorkout(user.id), getUnits(user.id)]), following = run?.programId === p.id;
  return (
    <>
      <WorkoutHero back={<Back href={following ? `/today?split=program&week=${week}&day=${day}` : `/programs/${p.id}?week=${week}`}>{following ? "Workout" : p.name}</Back>}
        name={p.days[day - 1].name} detail={`${p.name}, week ${week}, day ${day}. ${phaseOf(p, week).label}.`} items={itemsFor(p, week, day)}>
        {active ? <Link href={`/workout/${active.id}`} className="btn-primary !min-h-14 text-lg">Continue {active.name}</Link>
          : following ? <form action={startProgramDayAt.bind(null, week, day)}><Submit className="btn-primary !min-h-14 w-full text-lg"><Icon name="play" className="size-5" />Start workout</Submit></form>
          : <Link href={`/programs/${p.id}`} className="btn-primary !min-h-14 text-lg">See the program</Link>}
      </WorkoutHero>
      <WorkoutPreview unit={user.unit} units={units} items={itemsFor(p, week, day)} />
    </>
  );
}
