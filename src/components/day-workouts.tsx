"use client";
import { useState } from "react";
import { Icon } from "./icon";

/** A day with more than one workout shows one at a time, starting with the first that isn't done. */
export function DayWorkouts({ names, done, children }: { names: string[]; done: boolean[]; children: React.ReactNode[] }) {
  const [at, setAt] = useState(Math.max(0, done.indexOf(false)));
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label={`${names.length} workouts this day`} className="flex gap-1 rounded-xl bg-raised p-1">
        {names.map((name, i) => (
          <button key={i} type="button" aria-pressed={i === at} onClick={() => setAt(i)}
            className={`flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold transition-colors ${i === at ? "bg-ink text-bg" : "text-muted hover:text-ink"}`}>
            {done[i] && <Icon name="check" className="size-4" weight={3} />}<span className="truncate">{name}</span>{done[i] && <span className="sr-only">, done</span>}
          </button>
        ))}
      </div>
      {children[at]}
    </div>
  );
}
