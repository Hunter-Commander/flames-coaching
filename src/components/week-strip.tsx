"use client";
import { Icon } from "./icon";

export type StripDay = { day: string; letter: string; label: string; state: "done" | "planned" | "rest"; today: boolean };

/** Monday to Sunday at a glance. Tapping a day scrolls to it. */
export function WeekStrip({ days }: { days: StripDay[] }) {
  return (
    <div role="group" aria-label="Days of this week" className="panel grid grid-cols-7 gap-1 p-2">
      {days.map((d) => (
        <button key={d.day} type="button" aria-label={`${d.label}, ${d.today ? "today, " : ""}${d.state === "rest" ? "rest day" : d.state}`}
          onClick={() => document.getElementById(`day-${d.day}`)?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
          className={`flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-xl text-sm transition hover:bg-raised ${d.today ? "bg-raised font-semibold" : "text-muted"}`}>
          <span>{d.letter}</span>
          {d.state === "done" ? <span className="grid size-6 place-items-center rounded-full bg-done text-on-done"><Icon name="check" className="size-4" weight={3.2} /></span>
            : <span className="grid size-6 place-items-center"><span className={d.state === "planned" ? "size-3 rounded-full bg-(--mark)" : "h-0.5 w-2.5 rounded-full bg-line"} /></span>}
        </button>
      ))}
    </div>
  );
}
