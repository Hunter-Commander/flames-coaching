import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icon";
import { Submit } from "@/components/submit";
import { WorkoutPreview } from "@/components/workout-preview";
import { startProgramDayAt } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { getProgram, itemsFor, phaseOf } from "@/lib/programs";
import { getActiveRun, getActiveWorkout } from "@/lib/queries";

export const metadata = { title: "View workout" };

export default async function ProgramDay({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ week?: string; day?: string }> }) {
  const user = await requireUser(), p = getProgram((await params).id), q = await searchParams;
  const week = Number(q.week), day = Number(q.day);
  if (!p || !Number.isInteger(week) || week < 1 || week > p.weeks || !p.days[day - 1]) notFound();
  const [run, active] = await Promise.all([getActiveRun(user.id), getActiveWorkout(user.id)]), following = run?.programId === p.id;
  return (
    <>
      <div><Link href={following ? `/today?split=program&week=${week}&day=${day}` : `/programs/${p.id}?week=${week}`} className="text-muted hover:underline">{following ? "Workout" : p.name}</Link><h1>{p.days[day - 1].name}</h1>
        <p className="mt-1 text-muted">{p.name}, week {week}, day {day}. {phaseOf(p, week).label}.</p></div>
      {active ? <Link href={`/workout/${active.id}`} className="btn-light">Continue {active.name}</Link>
        : following ? <form action={startProgramDayAt.bind(null, week, day)}><Submit className="btn-blue !min-h-14 w-full text-lg"><Icon name="play" className="size-5" />Start workout</Submit></form>
        : <Link href={`/programs/${p.id}`} className="btn-light">See the program</Link>}
      <WorkoutPreview items={itemsFor(p, week, day)} />
    </>
  );
}
