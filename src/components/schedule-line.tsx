import { dayNames, lastDay, plural, progress, shortDay, type Schedule } from "@/lib/schedule";

/** A schedule in words, with how it's going. */
export function ScheduleLine({ schedule: s, trained, today }: { schedule: Schedule; trained: string[]; today: string }) {
  const p = progress(s, trained, today);
  return (
    <div className="text-sm">
      <p><span className="font-semibold">{dayNames(s.days)}</span> <span className="text-muted">for {plural(s.weeks, "week")}, {p.state === "soon" ? "starts" : "from"} {shortDay(s.startsOn)}</span></p>
      <span aria-hidden className="mt-2 block h-1.5 overflow-hidden rounded-full bg-raised"><span className="block h-full rounded-full bg-(--mark)" style={{ width: `${(p.done / p.total) * 100}%` }} /></span>
      <p className="mt-1.5 text-muted">
        {p.state === "soon" ? `${plural(p.total, "session")} planned, until ${shortDay(lastDay(s))}`
          : p.state === "on" && !p.done && !p.missed ? `Week ${p.week} of ${s.weeks}, ${plural(p.total, "session")} to go`
          : <>{p.state === "on" ? `Week ${p.week} of ${s.weeks}, ${p.thisWeek} of ${p.planned} this week. ` : `Ended ${shortDay(lastDay(s))}. `}{p.done} of {plural(p.total, "session")} done{p.missed > 0 && `, ${p.missed} missed`}</>}
      </p>
    </div>
  );
}
