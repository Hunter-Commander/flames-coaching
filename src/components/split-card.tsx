import Link from "next/link";
import { mainMuscles, setsByMuscle } from "@/lib/exercises";
import { planMinutes, toLevels } from "@/lib/stats";
import { BodyMap } from "./body-map";
import { Icon } from "./icon";
import { Submit } from "./submit";
import type { Items } from "./workout-preview";

type Props = {
  /** The day, such as "Mon, Dec 28" or "Day 2". */
  day?: string; name: string; detail?: string; items: Items; view: string;
  state?: "done" | "missed" | "today" | "next" | null;
  /** Inside another panel, so it has no frame of its own. */
  flat?: boolean;
  /** Null while another workout is in progress. */
  start: (() => Promise<void>) | null;
};
const badge = { today: "Today", next: "Next", missed: "Missed" };

/** One day of a split: what it trains, how long it takes, and the two things you can do with it. */
export function SplitCard({ day, name, detail, items, view, state, flat, start }: Props) {
  const muscles = mainMuscles(items), more = muscles.length - 3;
  const now = state === "today" || state === "next";
  return (
    <article aria-label={day ? `${day}: ${name}` : name} className={`flex h-full flex-col gap-3 ${flat ? "" : "panel p-4 sm:p-5"}`}>
      <div className="flex flex-1 items-center gap-3">
        <div className="min-w-0 flex-1 self-start">
          <p className="flex min-h-6 flex-wrap items-center gap-2 text-sm text-muted">{day}
            {state === "done" ? <span className="inline-flex items-center gap-1 rounded-full bg-done px-2.5 py-1 font-semibold leading-none text-on-done"><Icon name="check" className="size-3.5" weight={3.2} />Done</span>
              : state && <span className={`rounded-full px-2.5 py-1 font-semibold leading-none ${now ? "bg-accent text-white" : "bg-raised"}`}>{badge[state]}</span>}
          </p>
          <h3 className="mt-0.5 break-words text-2xl font-semibold leading-tight">{name}</h3>
          <p className="mt-1 leading-snug">{muscles.slice(0, 3).join(", ")}{more > 0 && <> <span className="whitespace-nowrap text-muted">and {more} more</span></>}</p>
          {detail && <p className="mt-1 text-sm text-muted">{detail}</p>}
        </div>
        <BodyMap levels={toLevels(setsByMuscle(items))} className="h-24 shrink-0 sm:h-36" />
      </div>
      <p className="flex flex-wrap gap-x-5 text-muted">
        {([[items.length, "exercise"], [items.reduce((n, i) => n + i.sets, 0), "set"], [planMinutes(items), "min"]] as const).map(([n, word]) => <span key={word}><strong className="font-semibold text-ink">{n}</strong> {word}{word !== "min" && n !== 1 && "s"}</span>)}
      </p>
      <div className={`grid gap-2 ${start ? "grid-cols-2" : ""}`}>
        <Link href={view} className="btn-quiet !px-2">View workout</Link>
        {start && <form action={start}><Submit className="btn-blue w-full !px-2">Start workout</Submit></form>}
      </div>
    </article>
  );
}
