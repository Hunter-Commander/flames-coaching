import Link from "next/link";
import { mainMuscles, setsByMuscle, summaryOf } from "@/lib/exercises";
import { planMinutes, toLevels } from "@/lib/stats";
import { BodyMap } from "./body-map";
import { Thumb } from "./thumb";

export type Items = { slug: string; sets: number; reps: number; restSeconds: number }[];

/** Exercises, sets and rough length, side by side. */
export function WorkoutFacts({ items }: { items: Items }) {
  const facts = [[items.length, items.length === 1 ? "Exercise" : "Exercises"], [items.reduce((n, i) => n + i.sets, 0), "Sets"], [`${planMinutes(items)}`, "Minutes"]] as const;
  return <dl className="grid grid-cols-3 divide-x divide-line rounded-xl bg-raised py-3 text-center">{facts.map(([v, k]) => <div key={k}><dd className="figure text-lg">{v}</dd><dt className="mt-1 text-sm text-muted">{k}</dt></div>)}</dl>;
}

const rest = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ""}` : `${s} s`);

/** Everything in a workout before you start it. */
export function WorkoutPreview({ items }: { items: Items }) {
  const sets = setsByMuscle(items);
  return (
    <>
      <WorkoutFacts items={items} />
      <section className="panel flex flex-wrap items-center justify-center gap-6 p-5 sm:p-6">
        <BodyMap levels={toLevels(sets)} className="h-52" />
        <div className="min-w-48 flex-1"><h2>Muscles</h2>
          <ul className="mt-3 flex flex-col gap-2">{mainMuscles(items).map((m) => <li key={m} className="flex justify-between gap-4"><span>{m}</span><span className="tabular-nums text-muted">{sets[m]} {sets[m] === 1 ? "set" : "sets"}</span></li>)}</ul>
          <p className="mt-3 text-sm text-muted">A muscle that only assists counts as half a set.</p>
        </div>
      </section>
      <section className="flex flex-col gap-3">
        <h2>Exercises</h2>
        <ol className="panel divide-y divide-line">
          {items.map((e, i) => (
            <li key={i}><Link href={`/exercises/${e.slug}`} className="flex items-center gap-3 p-4 transition hover:bg-raised sm:px-5">
              <Thumb exercise={summaryOf(e.slug)} /><span className="min-w-0 flex-1"><span className="block font-medium leading-snug">{summaryOf(e.slug).name}</span><span className="text-sm text-muted">{e.restSeconds ? `Rest ${rest(e.restSeconds)}` : "No rest"}</span></span>
              <span className="tabular-nums">{e.sets} × {e.reps}</span></Link></li>
          ))}
        </ol>
      </section>
    </>
  );
}
