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
    <article aria-label={day ? `${day}: ${name}` : name} className={`flex h-full flex-col gap-3 ${flat ? "" : "panel p-edge"}`}>
      <div className="relative flex flex-1 flex-col justify-end">
        <BodyMap levels={toLevels(setsByMuscle(items))} className={`absolute -right-2 -top-1 ${flat ? "h-38 sm:h-72" : "h-32"}`} />
        <div className={`relative flex flex-col items-start justify-end ${flat ? "min-h-37 pr-28 min-[360px]:pr-32 sm:min-h-72 sm:pr-64" : "min-h-32 pr-28"}`}>
          {(day || state) && <p className="mb-auto flex min-h-6 flex-wrap items-center gap-x-2 gap-y-1 pb-3 text-sm text-muted">
            {state === "done" ? <span className="inline-flex items-center gap-1 rounded-full bg-done px-2.5 py-1 font-semibold leading-none text-on-done"><Icon name="check" className="size-3.5" weight={3.2} />Done</span>
              : state && <span className={`rounded-full px-2.5 py-1 font-semibold leading-none ${now ? "bg-ink text-bg" : "bg-raised"}`}>{badge[state]}</span>}
            {day}
          </p>}
          <h3 className={`poster hyphens-auto break-words ${!flat ? "text-3xl" : name.length > 22 ? "text-4xl sm:text-6xl" : "text-4xl min-[360px]:text-5xl sm:text-7xl"}`} style={{ overflowWrap: "anywhere" }}>{name}</h3>
        </div>
      </div>
      <div>
        <p className="leading-snug">{muscles.slice(0, 3).join(", ")}{more > 0 && <> <span className="whitespace-nowrap text-muted">and {more} more</span></>}</p>
        {detail && <p className="mt-0.5 text-sm text-muted">{detail}</p>}
      </div>
      <Facts items={items} />
      <div className={`grid gap-2 ${start ? "grid-cols-2 min-[360px]:grid-cols-[2fr_3fr]" : ""}`}>
        <Link href={view} className={`${flat ? "btn-quiet sm:!min-h-13" : "btn-quiet"} !px-2`}><span>View<span className="sr-only min-[360px]:not-sr-only"> workout</span></span></Link>
        {start && <form action={start}><Submit className={`btn-blue w-full !px-2 ${flat ? "sm:!min-h-13" : ""}`}><Icon name="play" className="size-4.5 max-[359px]:hidden" />Start workout</Submit></form>}
      </div>
    </article>
  );
}

/** How much work it is: exercises, sets and minutes. */
export function Facts({ items }: { items: Items }) {
  return (
    <p className="flex flex-wrap gap-x-6 text-muted max-[359px]:gap-x-3.5">
      {([[items.length, "exercise"], [items.reduce((n, i) => n + i.sets, 0), "set"], [planMinutes(items), "min"]] as const).map(([n, word]) => <span key={word}><strong className="figure text-3xl text-ink max-[359px]:text-2xl">{n}</strong> {word}{word !== "min" && n !== 1 && "s"}</span>)}
    </p>
  );
}
