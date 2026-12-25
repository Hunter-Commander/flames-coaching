import Link from "next/link";
import { Icon, type IconName } from "@/components/icon";
import { ProgramCard } from "@/components/program-card";
import { SplitCard } from "@/components/split-card";
import { Submit } from "@/components/submit";
import { endProgram, startProgramDayAt, startWorkout } from "@/lib/actions";
import { WeekStrip } from "@/components/week-strip";
import { requireUser } from "@/lib/auth";
import { getMyCoach } from "@/lib/coach-queries";
import { exercises } from "@/lib/exercises";
import { isDay } from "@/lib/food";
import { getProgram, itemsFor, phaseOf, programs, progressOf } from "@/lib/programs";
import { dayKey, formatDate, getActiveRun, getActiveWorkout, getLogTotals, getPlanDates, getPlans, getPlanTimes, getTimeZone } from "@/lib/queries";
import { dayState, isPlanned, lastDay, plural, progress, scheduleOf, shortDay, WEEKDAYS } from "@/lib/schedule";
import { addDays, weekStart } from "@/lib/stats";
import { formatVolume } from "@/lib/units";

export const metadata = { title: "Workout" };
type Split = "week" | "program" | "any";

export default async function Workout({ searchParams }: { searchParams: Promise<{ split?: string; week?: string }> }) {
  const user = await requireUser(), q = await searchParams;
  const [plans, active, run, dates, totals, tz, coach] = await Promise.all([
    getPlans(user.id), getActiveWorkout(user.id), getActiveRun(user.id), getPlanDates(user.id), getLogTotals(user.id), getTimeZone(), getMyCoach(user.id),
  ]);
  const today = dayKey(new Date(), tz), from = (p: (typeof plans)[number]) => (coach && p.coachId === coach.id ? `From ${coach.name}` : "");

  // Routines with planned days make a calendar week. The others can be done on any day.
  const dated = plans.flatMap((p) => { const schedule = scheduleOf(p); return schedule ? [{ ...p, schedule }] : []; });
  const loose = plans.filter((p) => !scheduleOf(p));
  const times = await getPlanTimes(user.id, dated.map((p) => p.id));
  const trained = (id: string) => (times[id] ?? []).map((t) => dayKey(t, tz));
  const program = run && getProgram(run.programId), at = program && progressOf(program, run.trained);

  const splits: [Split, string][] = [];
  if (dated.length) splits.push(["week", "My week"]);
  if (program) splits.push(["program", program.name]);
  if (loose.length) splits.push(["any", "Any day"]);
  const running = dated.some((p) => today >= p.schedule.startsOn && today <= lastDay(p.schedule));
  const split = splits.find(([s]) => s === q.split)?.[0] ?? (running ? "week" : splits.find(([s]) => s !== "week")?.[0] ?? splits[0]?.[0]);

  return (
    <>
      <h1>Workout</h1>

      {active && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-accent p-5">
          <div><p className="text-sm">In progress</p><h2>{active.name}</h2></div>
          <Link href={`/workout/${active.id}`} className="btn-light w-full sm:w-auto"><Icon name="play" className="size-5" />Continue workout</Link>
        </section>
      )}

      <section aria-label="Your split" className="flex flex-col gap-4">
        {splits.length > 1 && <div className="chips" role="group" aria-label="Split">{splits.map(([s, label]) => <Link key={s} scroll={false} href={`/today?split=${s}`} className="chip" aria-current={s === split}>{label}</Link>)}</div>}
        {split === "week" ? week() : split === "program" ? programWeek() : split === "any" ? (
          <>
            <p className="text-muted">Workouts with no set days. Edit one in the workout builder to put it in your week.</p>
            <ul className="grid gap-3 md:grid-cols-2">
              {loose.map((p) => <li key={p.id}><SplitCard name={p.name} items={p.exercises} view={`/plans/${p.id}/view`} start={active ? null : startWorkout.bind(null, p.id)}
                detail={[from(p), dates[p.id] ? `Last done ${formatDate(dates[p.id], tz)}` : "Not done yet"].filter(Boolean).join(". ")} /></li>)}
            </ul>
          </>
        ) : (
          <>
            <div className="panel flex flex-col gap-4 p-5"><div><h2>No split yet</h2><p className="mt-1 text-muted">Build your own workouts and give them days, or follow a program.</p></div><Link href="/plans/new" className="btn-light">Build a workout</Link></div>
            <ProgramCard program={programs[0]} /><Link href="/programs" className="btn-quiet">See all programs</Link>
          </>
        )}
      </section>

      <nav aria-label="More for workouts">
        <ul className="panel divide-y divide-line overflow-hidden">
          <More href="/history" icon="history" title="Workout logs" text={totals.last ? `${plural(totals.n, "workout")}, last on ${formatDate(totals.last, tz)}` : "Nothing logged yet"} />
          <More href="/exercises" icon="exercises" title="Exercise library" text={`${exercises.length} exercises by muscle and equipment`} />
          <More href="/plans" icon="edit" title="Workout builder" text={plans.length ? `${plural(plans.length, "routine")}. Make, edit and plan them` : "Make your own workouts and pick their days"} />
        </ul>
      </nav>
    </>
  );

  function week() {
    const first = weekStart(dated.map((p) => p.schedule.startsOn).sort()[0]), last = weekStart(dated.map((p) => lastDay(p.schedule)).sort().at(-1)!);
    const now = weekStart(today), asked = q.week && isDay(q.week) ? weekStart(q.week) : now;
    const monday = asked < first ? first : asked > last ? last : asked;
    const title = monday === now ? "This week" : monday === addDays(now, 7) ? "Next week" : monday === addDays(now, -7) ? "Last week" : `Week of ${shortDay(monday)}`;
    const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
    const link = (d: string) => `/today?split=week&week=${d}`;
    return (
      <>
        <Stepper title={title} text={`${shortDay(monday)} to ${shortDay(addDays(monday, 6))}`} back={monday > first ? link(addDays(monday, -7)) : null} next={monday < last ? link(addDays(monday, 7)) : null} />
        <WeekStrip days={days.map((day, i) => {
          const list = dated.filter((p) => isPlanned(p.schedule, day)), done = list.every((p) => dayState(p.schedule, trained(p.id), day, today) === "done");
          return { day, letter: WEEKDAYS[i], label: shortDay(day), today: day === today, state: !list.length ? "rest" : done ? "done" : "planned" };
        })} />
        <ol className="grid gap-3 md:grid-cols-2">
          {days.flatMap((day) => {
            const list = dated.filter((p) => isPlanned(p.schedule, day));
            const label = new Date(`${day}T12:00:00Z`).toLocaleDateString("en", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });
            if (!list.length) return <li key={day} id={`day-${day}`} className="scroll-mt-4 flex self-start items-center justify-between gap-3 rounded-2xl border border-line px-5 py-3 text-muted"><span>{label}</span><span>{day === today ? "Rest day, today" : "Rest day"}</span></li>;
            return list.map((p, i) => (
              <li key={day + p.id} id={i ? undefined : `day-${day}`} className="scroll-mt-4"><SplitCard day={label} name={p.name} items={p.exercises} view={`/plans/${p.id}/view`} start={active ? null : startWorkout.bind(null, p.id)}
                state={dayState(p.schedule, trained(p.id), day, today) ?? (day === today ? "today" : null)}
                detail={[from(p), `Week ${progress(p.schedule, [], day).week} of ${p.schedule.weeks}`].filter(Boolean).join(", ")} /></li>
            ));
          })}
        </ol>
      </>
    );
  }

  function programWeek() {
    if (!program || !at || !run) return null;
    const n = Math.min(program.weeks, Math.max(1, Number.parseInt(q.week ?? "") || at.week)), link = (w: number) => `/today?split=program&week=${w}`;
    return (
      <>
        <Stepper title={`Week ${n} of ${program.weeks}`} text={phaseOf(program, n).label} back={n > 1 ? link(n - 1) : null} next={n < program.weeks ? link(n + 1) : null} />
        {at.finished && (
          <div className="panel flex flex-col gap-3 p-5"><h2>Program complete</h2><p>You trained all {program.weeks * program.days.length} days. Pick what comes next.</p>
            <form action={endProgram}><Submit className="btn-light w-full">Choose a new program</Submit></form></div>
        )}
        <ol className="grid gap-3 md:grid-cols-2">
          {program.days.map((d, i) => (
            <li key={d.name}><SplitCard day={`Day ${i + 1}`} name={d.name} items={itemsFor(program, n, i + 1)} view={`/programs/${program.id}/day?week=${n}&day=${i + 1}`}
              start={active ? null : startProgramDayAt.bind(null, n, i + 1)} state={at.done.has(`${n}-${i + 1}`) ? "done" : !at.finished && at.week === n && at.day === i + 1 ? "next" : null} /></li>
          ))}
        </ol>
        <p className="text-sm text-muted">{formatVolume(run.trained.reduce((sum, t) => sum + t.volume, 0), user.unit)} lifted in {run.trained.reduce((sum, t) => sum + t.sets, 0)} sets so far. <Link href={`/programs/${program.id}`} className="link">About {program.name}</Link></p>
      </>
    );
  }
}

function Stepper({ title, text, back, next }: { title: string; text: string; back: string | null; next: string | null }) {
  const arrow = (href: string | null, label: string, icon: IconName) => (href
    ? <Link href={href} scroll={false} aria-label={label} className="grid size-11 place-items-center rounded-full bg-raised transition hover:brightness-125 active:scale-95"><Icon name={icon} className="size-5" /></Link>
    : <span className="size-11" />);
  return <div className="flex items-center justify-between gap-3">{arrow(back, "Week before", "back")}<div className="text-center" aria-live="polite"><h2>{title}</h2><p className="text-sm text-muted">{text}</p></div>{arrow(next, "Week after", "next")}</div>;
}

function More({ href, icon, title, text }: { href: string; icon: IconName; title: string; text: string }) {
  return (
    <li><Link href={href} className="flex items-center gap-4 p-4 transition hover:bg-raised sm:px-5">
      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-raised"><Icon name={icon} /></span>
      <span className="min-w-0 flex-1"><span className="block text-lg font-semibold">{title}</span><span className="text-sm text-muted">{text}</span></span><Icon name="next" className="size-5 text-muted" /></Link></li>
  );
}
