import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icon";
import { Cover, LevelChip } from "@/components/program-card";
import { Submit } from "@/components/submit";
import { Thumb } from "@/components/thumb";
import { endProgram, startProgram, startProgramDay } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { summaryOf } from "@/lib/exercises";
import { getProgram, itemsFor, phaseOf, progressOf } from "@/lib/programs";
import { getActiveRun, getActiveWorkout } from "@/lib/queries";
import { planMinutes } from "@/lib/stats";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ week?: string }> };
export async function generateMetadata({ params }: Props) {
  return { title: getProgram((await params).id)?.name ?? "Not found" };
}

export default async function ProgramPage({ params, searchParams }: Props) {
  const user = await requireUser();
  const p = getProgram((await params).id);
  if (!p) notFound();
  const [run, active] = await Promise.all([getActiveRun(user.id), getActiveWorkout(user.id)]);
  const at = run?.programId === p.id ? progressOf(p, run.trained) : null;
  const week = Math.min(p.weeks, Math.max(1, Number.parseInt((await searchParams).week ?? "") || at?.week || 1));
  const phase = phaseOf(p, week);
  const minutes = p.days.map((_, i) => planMinutes(itemsFor(p, 1, i + 1)));
  const range = Math.min(...minutes) === Math.max(...minutes) ? `${minutes[0]}` : `${Math.min(...minutes)}-${Math.max(...minutes)}`;
  return (
    <>
      <section className="panel -mx-4 -mt-2 overflow-hidden !rounded-t-none sm:mx-0 sm:!rounded-t-2xl">
        <Cover program={p} tall>
          <Link href="/programs" aria-label="All programs" className="absolute left-3 top-3 grid size-11 place-items-center rounded-full bg-bg/70"><Icon name="back" /></Link>
          <div className="flex flex-col items-center text-center">
            <LevelChip level={p.level} />
            <h1 className="poster mt-4 !text-6xl sm:!text-7xl">{p.name}</h1>
            <p className="mt-3 max-w-md text-muted">{p.blurb}</p>
          </div>
        </Cover>
        <dl className="grid grid-cols-3 divide-x divide-line px-2 pb-6 pt-2 text-center">
          {[[`${p.days.length}×`, "Per week"], [String(p.weeks), "Weeks"], [range, "Minutes"]].map(([v, k]) => <div key={k}><dd className="figure text-3xl">{v}</dd><dt className="mt-1 text-sm text-muted">{k}</dt></div>)}
        </dl>
        <div className="px-5 pb-5 sm:px-8 sm:pb-8">
          {at && !at.finished && !active ? <form action={startProgramDay}><Submit className="btn-primary !min-h-14 w-full text-lg">Start week {at.week}, day {at.day}</Submit></form>
            : !at && <form action={startProgram.bind(null, p.id)}>
                <Submit className="btn-primary !min-h-14 w-full text-lg" confirm={run ? { title: `Switch to ${p.name}?`, text: "Your current program stops here. The workouts you logged stay in your history.", action: "Switch program" } : undefined}>Start program</Submit>
              </form>}
        </div>
      </section>

      <div className="chips" role="group" aria-label="Week">
        {Array.from({ length: p.weeks }, (_, i) => i + 1).map((n) => <Link key={n} scroll={false} href={`/programs/${p.id}?week=${n}`} className="chip" aria-current={n === week}>Week {n}</Link>)}
      </div>
      <p className="text-muted">{phase.label}. {phase.fewerSets ? "One set less of everything, so you recover." : phase.cut ? `${phase.cut} reps fewer per set than phase 1, so go heavier.` : "Learn the lifts and find your working weights."}</p>

      <ol className="grid gap-3 md:grid-cols-2">
        {p.days.map((d, i) => {
          const items = itemsFor(p, week, i + 1), done = at?.done.has(`${week}-${i + 1}`);
          return (
            <li key={d.name} className="panel p-edge">
              <div className="flex items-center justify-between gap-3"><h2><Link href={`/programs/${p.id}/day?week=${week}&day=${i + 1}`} className="inline-flex min-h-11 items-center gap-1 hover:underline">Day {i + 1}: {d.name}<Icon name="next" className="size-5 text-muted" /></Link></h2>{done && <span className="grid size-7 place-items-center rounded-full bg-done text-on-done"><Icon name="check" className="size-4" weight={3.2} /><span className="sr-only">Done</span></span>}</div>
              <ul className="mt-4 flex flex-col gap-3">
                {items.map((e) => (
                  <li key={e.slug}><Link href={`/exercises/${e.slug}`} className="flex items-center gap-3 hover:underline"><Thumb exercise={summaryOf(e.slug)} className="size-11" /><span className="flex-1 font-medium leading-snug">{summaryOf(e.slug).name}</span><span className="tabular-nums text-muted">{e.sets} × {e.reps}</span></Link></li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>
      {at && <form action={endProgram} className="text-center"><Submit className="btn-text !text-danger" confirm={{ title: "Stop this program?", text: "Your place in it is lost, but the workouts you logged stay in your history.", action: "Stop program" }}>Stop program</Submit></form>}
    </>
  );
}
