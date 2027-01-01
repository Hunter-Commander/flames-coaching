import { redirect } from "next/navigation";
import { getIntake } from "@/lib/intake-queries";
import Link from "next/link";
import { Icon, type IconName } from "@/components/icon";
import { ProgramCard } from "@/components/program-card";
import { SplitCard } from "@/components/split-card";
import { Submit } from "@/components/submit";
import { endProgram, startProgramDayAt, startWorkout } from "@/lib/actions";
import { DayWorkouts } from "@/components/day-workouts";
import { WeekDeck } from "@/components/week-deck";
import { requireUser } from "@/lib/auth";
import { hasCheckedIn } from "@/lib/check-in-queries";
import { getMyCoach } from "@/lib/coach-queries";
import { exercises } from "@/lib/exercises";
import { isDay } from "@/lib/food";
import { getProgram, itemsFor, phaseOf, programs, progressOf } from "@/lib/programs";
import { dayKey, formatDate, getActiveRun, getActiveWorkout, getLogTotals, getPlanDates, getPlans, getPlanTimes, getTimeZone } from "@/lib/queries";
import { dayState, isPlanned, lastDay, plural, scheduleOf, WEEKDAYS } from "@/lib/schedule";
import { addDays, weekStart } from "@/lib/stats";
import { formatVolume } from "@/lib/units";

export const metadata = { title: "Workout" };
type Split = "week" | "program" | "any";

export default async function Workout({ searchParams }: { searchParams: Promise<{ split?: string; week?: string; day?: string }> }) {
  const user = await requireUser(), q = await searchParams;
  const tz = await getTimeZone(), today = dayKey(new Date(), tz);
  const [plans, active, run, dates, totals, coach, intake, checkedIn] = await Promise.all([
    getPlans(user.id), getActiveWorkout(user.id), getActiveRun(user.id), getPlanDates(user.id), getLogTotals(user.id), getMyCoach(user.id), getIntake(user.id), hasCheckedIn(user.id, weekStart(today)),
  ]);
  // New people answer a few questions first, or skip them. It never gets in the way of a workout.
  if (!intake.asked && !active) redirect("/welcome");
  const from = (p: (typeof plans)[number]) => (coach && p.coachId === coach.id ? `From ${coach.name}` : "");

  // Routines with planned days make a calendar week. The others can be done on any day.
  const dated = plans.flatMap((p) => { const schedule = scheduleOf(p); return schedule ? [{ ...p, schedule }] : []; });
  const loose = plans.filter((p) => !scheduleOf(p));
  const times = await getPlanTimes(user.id, dated.map((p) => p.id));
  const trained = (id: string) => (times[id] ?? []).map((t) => dayKey(t, tz));
  const program = run && getProgram(run.programId), at = program && progressOf(program, run.trained);

  // The address can ask for one of these. The first link under the week switches between the week and the program.
  const splits: Split[] = [...(dated.length ? ["week" as const] : []), ...(program ? ["program" as const] : []), ...(loose.length ? ["any" as const] : [])];
  /** The day asked for in the address, counted from 0. */
  const asDay = (count: number) => { const n = Number(q.day); return Number.isInteger(n) && n >= 1 && n <= count ? n - 1 : null; };
  const running = dated.some((p) => today >= p.schedule.startsOn && today <= lastDay(p.schedule));
  const split = splits.find((s) => s === q.split) ?? (running ? "week" : splits.find((s) => s !== "week") ?? splits[0]);

  const links: [string, IconName, string, string][] = [
    ...(split === "program" && dated.length ? [["/today?split=week", "play", "My week", plural(dated.length, "planned routine")] as [string, IconName, string, string]]
      : split !== "program" && program && at ? [["/today?split=program", "play", program.name, at.finished ? "Complete" : `Week ${at.week} of ${program.weeks}`] as [string, IconName, string, string]] : []),
    // A reminder: once it's done, the way there is Progress.
    ...(checkedIn ? [] : [["/check-in", "note", "Weekly check-in", "Due"] as [string, IconName, string, string]]),
    ["/plans", "edit", "Workout builder", plural(plans.length, "routine")],
    ["/exercises", "exercises", "Exercise library", `${exercises.length.toLocaleString("en")} moves`],
    ["/history", "history", "Workout logs", `${totals.n} logged`],
  ];

  return (
    <>
      <h1 className="sr-only">Workout</h1>

      {active && (
        <section className="flex flex-wrap items-center justify-between gap-4 lead rounded-(--corner) p-edge">
          <div><p className="text-sm">In progress</p><h2 className="poster !text-4xl">{active.name}</h2></div>
          <Link href={`/workout/${active.id}`} className="btn-light w-full sm:w-auto"><Icon name="play" className="size-5" />Continue workout</Link>
        </section>
      )}

      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-end lg:gap-6">
      <section aria-label="Your split" className="flex min-w-0 flex-col gap-3 sm:gap-4">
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
            <div className="panel flex flex-col gap-4 p-edge"><div><h2>No split yet</h2><p className="mt-1 text-muted">Build your own workouts and give them days, or follow a program.</p></div><Link href="/plans/new" className="btn-primary">Build a workout</Link></div>
            <ProgramCard program={programs[0]} /><Link href="/programs" className="btn-quiet">See all programs</Link>
          </>
        )}
      </section>
      <nav aria-label="Your training" className="panel overflow-hidden">
        <ul className="divide-y divide-line">
          {links.map(([href, icon, title, note]) => (
            <li key={href}><Link href={href} className="flex min-h-11 items-center gap-3 px-edge transition hover:bg-raised max-[359px]:gap-2">
              <Icon name={icon} className="size-5 shrink-0 text-muted" /><span className="min-w-0 flex-1 truncate font-medium">{title}</span>
              <span className="shrink-0 text-sm text-muted max-[359px]:text-xs">{note}</span><Icon name="next" className="size-4 shrink-0 text-muted" /></Link></li>
          ))}
        </ul>
      </nav>
      </div>
    </>
  );

  function week() {
    const first = weekStart(dated.map((p) => p.schedule.startsOn).sort()[0]), last = weekStart(dated.map((p) => lastDay(p.schedule)).sort().at(-1)!);
    const now = weekStart(today), asked = q.week && isDay(q.week) ? weekStart(q.week) : now;
    const monday = asked < first ? first : asked > last ? last : asked;
    // Week 1 is the week the first planned routine starts.
    const number = (start: string) => Math.round((Date.parse(start) - Date.parse(first)) / 6048e5) + 1;
    const near = monday === now ? "This week" : monday === addDays(now, 7) ? "Next week" : monday === addDays(now, -7) ? "Last week" : "";
    const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
    const link = (d: string) => `/today?split=week&week=${d}`;
    const long = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });
    const weekday = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en", { weekday: "long", timeZone: "UTC" });
    const on = (day: string) => dated.filter((p) => isPlanned(p.schedule, day)), first7 = days.findIndex((d) => on(d).length);
    const start = asDay(days.length) ?? Math.max(0, days.includes(today) ? days.indexOf(today) : first7);
    return (
      <WeekDeck key={`${monday}-${start}`} title={`Week ${number(monday)}`} text={near} quiet start={start}
        back={monday > first ? link(addDays(monday, -7)) : null} next={monday < last ? link(addDays(monday, 7)) : null}
        days={days.map((day, i) => {
          const list = on(day), done = list.every((p) => dayState(p.schedule, trained(p.id), day, today) === "done");
          return { key: day, short: WEEKDAYS[i], label: long(day), today: day === today, plan: list.map((p) => p.name).join(", ") || "Rest day", count: list.length, state: !list.length ? "rest" : done ? "done" : "planned" };
        })}
        slides={days.map((day) => {
          const list = on(day), ahead = list.length ? undefined : Array.from({ length: 14 }, (_, i) => addDays(day, i + 1)).find((d) => on(d).length);
          if (!list.length) return (
            <div className="flex min-h-52 flex-col items-center justify-center gap-2 text-center"><p className="text-sm text-muted">{weekday(day)}{day === today && ", today"}</p><h3 className="poster text-6xl">Rest day</h3>
              {ahead && <p className="text-muted">Next up: {on(ahead)[0].name} on {weekday(ahead)}{ahead > days[6] && `, week ${number(weekStart(ahead))}`}</p>}</div>
          );
          const cards = list.map((p) => (
            <SplitCard key={p.id} flat day={weekday(day)} name={p.name} items={p.exercises} view={`/plans/${p.id}/view?on=${day}`} start={active ? null : startWorkout.bind(null, p.id)}
              state={dayState(p.schedule, trained(p.id), day, today) ?? (day === today ? "today" : null)}
              detail={[from(p), `${p.schedule.weeks}-week plan`].filter(Boolean).join(", ")} />
          ));
          return cards.length === 1 ? cards[0] : <DayWorkouts names={list.map((p) => p.name)} done={list.map((p) => dayState(p.schedule, trained(p.id), day, today) === "done")}>{cards}</DayWorkouts>;
        })} />
    );
  }

  function programWeek() {
    if (!program || !at || !run) return null;
    const n = Math.min(program.weeks, Math.max(1, Number.parseInt(q.week ?? "") || at.week)), link = (w: number) => `/today?split=program&week=${w}`;
    const start = asDay(program.days.length) ?? (!at.finished && at.week === n ? at.day - 1 : 0);
    return (
      <>
        {at.finished && (
          <div className="panel flex flex-col gap-3 p-edge"><h2>Program complete</h2><p>You trained all {program.weeks * program.days.length} days. Pick what comes next.</p>
            <form action={endProgram}><Submit className="btn-primary w-full">Choose a new program</Submit></form></div>
        )}
        <WeekDeck key={`${n}-${start}`} title={`Week ${n} of ${program.weeks}`} text={phaseOf(program, n).label} back={n > 1 ? link(n - 1) : null} next={n < program.weeks ? link(n + 1) : null} start={start}
          days={program.days.map((d, i) => ({ key: `${i + 1}`, short: `Day ${i + 1}`, label: `Day ${i + 1}`, plan: d.name, state: at.done.has(`${n}-${i + 1}`) ? "done" : "planned" }))}
          slides={program.days.map((d, i) => (
            <SplitCard key={d.name} flat day={`Day ${i + 1}`} name={d.name} items={itemsFor(program, n, i + 1)} view={`/programs/${program.id}/day?week=${n}&day=${i + 1}`}
              start={active ? null : startProgramDayAt.bind(null, n, i + 1)} state={at.done.has(`${n}-${i + 1}`) ? "done" : !at.finished && at.week === n && at.day === i + 1 ? "next" : null} />
          ))} />
        <p className="text-sm text-muted">{formatVolume(run.trained.reduce((sum, t) => sum + t.volume, 0), user.unit)} lifted in {run.trained.reduce((sum, t) => sum + t.sets, 0)} sets so far. <Link href={`/programs/${program.id}`} className="link">About {program.name}</Link></p>
      </>
    );
  }
}
