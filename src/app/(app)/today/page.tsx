import Link from "next/link";
import { Icon } from "@/components/icon";
import { ProgramCard } from "@/components/program-card";
import { ScheduleLine } from "@/components/schedule-line";
import { Submit } from "@/components/submit";
import { Thumb } from "@/components/thumb";
import { endProgram, startProgramDay, startWorkout } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { getMyCoach, getProfile } from "@/lib/coach-queries";
import { summaryOf } from "@/lib/exercises";
import { getProgram, itemsFor, phaseOf, programs, progressOf } from "@/lib/programs";
import { dayKey, formatDate, getActiveRun, getActiveWorkout, getPlanDates, getPlans, getPlanTimes, getTimeZone } from "@/lib/queries";
import { progress, scheduleOf } from "@/lib/schedule";
import { planMinutes } from "@/lib/stats";
import { formatVolume } from "@/lib/units";

export const metadata = { title: "Workout" };

export default async function Today() {
  const user = await requireUser();
  const [plans, active, run, dates, tz, coach, profile] = await Promise.all([
    getPlans(user.id), getActiveWorkout(user.id), getActiveRun(user.id), getPlanDates(user.id), getTimeZone(), getMyCoach(user.id), getProfile(user.id),
  ]);
  const mine = coach ? plans.filter((p) => p.coachId === coach.id && scheduleOf(p)) : [];
  const times = await getPlanTimes(user.id, mine.map((p) => p.id)), today = dayKey(new Date(), tz);
  const trained = (id: string) => (times[id] ?? []).map((t) => dayKey(t, tz));
  const due = mine.filter((p) => progress(scheduleOf(p)!, trained(p.id), today).due);
  const program = run && getProgram(run.programId);
  const at = program && progressOf(program, run.trained);
  const items = program && at ? itemsFor(program, at.week, at.day) : [];

  return (
    <>
      <div className="flex items-center justify-between gap-3"><h1>Workout</h1><Link href="/programs" className="btn-quiet !min-h-11 !px-4"><Icon name="program" className="size-5" />Programs</Link></div>

      {active && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-accent p-5">
          <div><p className="text-sm">In progress</p><h2>{active.name}</h2></div>
          <Link href={`/workout/${active.id}`} className="btn-light w-full sm:w-auto"><Icon name="play" className="size-5" />Continue workout</Link>
        </section>
      )}

      {due.length > 0 && (
        <section aria-label="Planned for today" className="flex flex-col gap-3">
          <h2>Planned for today</h2>
          <ul className="flex flex-col gap-3">
            {due.map((p) => { const s = scheduleOf(p)!; return (
              <li key={p.id} className="panel flex flex-wrap items-center gap-4 p-5">
                <div className="min-w-0 flex-1 basis-40"><h3 className="break-words text-lg">{p.name}</h3><p className="text-sm text-muted">From {coach!.name}, week {progress(s, trained(p.id), today).week} of {s.weeks}</p></div>
                {!active && <form action={startWorkout.bind(null, p.id)}><Submit className="btn-light"><Icon name="play" className="size-5" />Start</Submit></form>}
              </li>
            ); })}
          </ul>
        </section>
      )}

      {program && at ? (
        <section className="panel p-5 sm:p-6">
          <p className="text-sm text-muted">{at.finished ? "Program complete" : `Active program, week ${at.week} of ${program.weeks}`}</p>
          <h2 className="!text-2xl"><Link href={`/programs/${program.id}`} className="inline-flex items-center gap-1 hover:underline">{program.name}<Icon name="next" className="size-5 text-muted" /></Link></h2>
          <ol className="mt-4 flex items-center" aria-label={`Week ${at.week}`}>
            {program.days.map((d, i) => {
              const done = at.done.has(`${at.week}-${i + 1}`), now = !at.finished && i + 1 === at.day;
              return (
                <li key={d.name} className="flex flex-1 items-center last:flex-none">
                  <span title={d.name} className={`grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold ${done ? "bg-raised text-ink" : now ? "bg-ink text-bg" : "border border-line text-muted"}`}>
                    {done ? <Icon name="check" className="size-4" weight={3} /> : i + 1}<span className="sr-only">{d.name}{done ? ", done" : now ? ", next" : ""}</span>
                  </span>
                  {i < program.days.length - 1 && <span className={`mx-1.5 h-0.5 flex-1 rounded-full ${done ? "bg-muted" : "bg-line"}`} />}
                </li>
              );
            })}
          </ol>
          <dl className="mt-5 grid grid-cols-2 divide-x divide-line rounded-xl bg-raised py-3 text-center">
            <div><dd className="figure text-lg">{formatVolume(run.trained.reduce((n, t) => n + t.volume, 0), user.unit)}</dd><dt className="mt-1 text-sm text-muted">Lifted so far</dt></div>
            <div><dd className="figure text-lg">{run.trained.reduce((n, t) => n + t.sets, 0)}</dd><dt className="mt-1 text-sm text-muted">Sets logged</dt></div>
          </dl>
          {at.finished ? (
            <div className="mt-5 flex flex-col gap-3">
              <p>You trained all {program.weeks * program.days.length} days. Pick what comes next.</p>
              <form action={endProgram}><Submit className="btn-light w-full">Choose a new program</Submit></form>
            </div>
          ) : (
            <>
              <div className="mt-5 flex items-baseline justify-between gap-3"><h3 className="text-lg">{program.days[at.day - 1].name}</h3><span className="text-sm text-muted">{phaseOf(program, at.week).label}, {planMinutes(items)} min</span></div>
              <ul className="mt-3 flex flex-col gap-3">
                {items.map((e) => (
                  <li key={e.slug} className="flex items-center gap-3"><Thumb exercise={summaryOf(e.slug)} className="size-11" /><span className="flex-1 font-medium leading-snug">{summaryOf(e.slug).name}</span><span className="tabular-nums text-muted">{e.sets} × {e.reps}</span></li>
                ))}
              </ul>
              {!active && <form action={startProgramDay} className="mt-5"><Submit className="btn-light !min-h-14 w-full text-lg">Start day {at.day}</Submit></form>}
            </>
          )}
        </section>
      ) : (
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between"><h2>Follow a program</h2><Link href="/programs" className="text-link">See all</Link></div>
          <ProgramCard program={programs[0]} />
        </section>
      )}

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between"><h2>Routines</h2><Link href="/plans/new" className="btn-quiet !min-h-11 !px-4"><Icon name="plus" className="size-5" />New</Link></div>
        {!active && <form action={startWorkout.bind(null, null)}><Submit className="btn-quiet w-full !justify-start"><Icon name="plus" className="size-5" />Start empty workout</Submit></form>}
        {!plans.length && <p className="panel p-5 text-muted">No routines yet. Make your own, or <Link href="/programs#routines" className="link">copy a ready-made one</Link>.</p>}
        <ul className="grid gap-3 md:grid-cols-2">
          {plans.map((p) => (
            <li key={p.id} className="panel flex flex-col gap-3 p-5">
              <div className="flex items-start justify-between gap-3">
                <div>{coach && p.coachId === coach.id && <p className="text-sm text-muted">From {coach.name}</p>}<h3 className="text-lg">{p.name}</h3></div>
                <Link href={`/plans/${p.id}`} aria-label={`Edit ${p.name}`} className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-raised hover:text-ink"><Icon name="edit" className="size-5" /></Link>
              </div>
              {coach && p.coachId === coach.id && p.coachNote && <p className="whitespace-pre-line break-words rounded-xl bg-raised px-4 py-3">{p.coachNote}</p>}
              <p className="line-clamp-2 flex-1 text-muted">{p.exercises.map((e) => summaryOf(e.slug).name).join(", ")}</p>
              {coach && p.coachId === coach.id && scheduleOf(p) && <ScheduleLine schedule={scheduleOf(p)!} trained={trained(p.id)} today={today} />}
              <p className="text-sm text-muted">{planMinutes(p.exercises)} min. {dates[p.id] ? `Last done ${formatDate(dates[p.id], tz)}` : "Not done yet"}</p>
              {!active && <form action={startWorkout.bind(null, p.id)}><Submit className="btn-blue w-full">Start routine</Submit></form>}
              {profile.coaching && <Link href={`/coach/assign?routine=${p.id}`} className="btn-quiet !min-h-11">Assign to clients</Link>}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
