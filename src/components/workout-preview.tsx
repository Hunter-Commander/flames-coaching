import Link from "next/link";
import { mainMuscles, setsByMuscle, summaryOf } from "@/lib/exercises";
import { groupName, groupsOf } from "@/lib/groups";
import { setsOf } from "@/lib/plan-sets";
import type { Item } from "@/lib/programs";
import { plural } from "@/lib/schedule";
import { toLevels } from "@/lib/stats";
import { formatWeight, type Unit, type Units } from "@/lib/units";
import { BodyMap } from "./body-map";
import { SetTag } from "./set-tag";
import { Icon } from "./icon";
import { Facts } from "./split-card";
import { Thumb } from "./thumb";

export type Items = Item[];

const rest = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ""}` : `${s} s`);

/** The workout you're about to do: its name, what it trains, how much it is, and the way in. */
export function WorkoutHero({ back, name, detail, items, children }: { back: React.ReactNode; name: string; detail?: string; items: Items; children: React.ReactNode }) {
  return (
    <section className="stage flex flex-col gap-5 p-edge sm:p-8" aria-label={name}>
      <div>{back}</div>
      <div className="flex flex-col gap-5 sm:flex-row-reverse sm:items-end sm:justify-between">
        <BodyMap levels={toLevels(setsByMuscle(items))} className="-mt-8 h-56 shrink-0 sm:-mt-16 sm:h-80" />
        <div className="min-w-0"><h1 className="poster break-words !text-6xl sm:!text-7xl">{name}</h1>{detail && <p className="mt-2 text-muted">{detail}</p>}</div>
      </div>
      <Facts items={items} />
      {children}
    </section>
  );
}

/** Set by set, for exercises where they aren't all the same. */
function Sets({ item, unit }: { item: Item; unit: Unit }) {
  let n = 0;
  return (
    <ol className="flex flex-col gap-2 px-edge pb-4 tabular-nums">
      {setsOf(item).map((s, i) => (
        <li key={i} className="flex items-center gap-3"><SetTag kind={s.kind} n={s.kind === "warmup" ? 0 : ++n} />
          <span className="flex-1 font-medium">{s.weight ? `${formatWeight(s.weight, unit)} × ${s.reps}` : `${s.reps} ${s.reps === 1 ? "rep" : "reps"}`}</span>
          <span className="text-sm text-muted">{s.restSeconds ? `Rest ${rest(s.restSeconds)}` : "No rest"}</span></li>
      ))}
    </ol>
  );
}

/** What a superset or giant set says above its exercises. */
function GroupHead({ group }: { group: Items }) {
  const rounds = Math.max(...group.map((e) => e.sets)), pause = Math.max(...group.flatMap((e) => setsOf(e).map((s) => s.restSeconds)));
  return <div className="flex items-center gap-3 bg-raised px-edge py-2.5"><Icon name="link" className="size-5 shrink-0" /><p className="leading-snug"><span className="block font-semibold">{groupName(group.length)}</span><span className="text-sm text-muted">{plural(rounds, "round")}, back to back. {pause ? `Rest ${rest(pause)} after each round` : "No rest"}</span></p></div>;
}

/** Everything in a workout before you start it. */
export function WorkoutPreview({ items, unit, units }: { items: Items; unit: Unit; units: Units }) {
  const sets = setsByMuscle(items), muscles = mainMuscles(items), most = Math.max(...muscles.map((m) => sets[m]));
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <section className="flex flex-col gap-3">
        <h2>Exercises</h2>
        <ol className="panel divide-y divide-line overflow-hidden">
          {groupsOf(items).map((group, g) => <li key={g}>{group.length > 1 && <GroupHead group={group} />}<ol className="divide-y divide-line">{group.map((e, i) => (
            <li key={i}><Link href={`/exercises/${e.slug}`} className="flex items-center gap-3 px-edge py-4 transition hover:bg-raised">
              <Thumb exercise={summaryOf(e.slug)} /><span className="min-w-0 flex-1"><span className="block font-medium leading-snug">{summaryOf(e.slug).name}</span><span className="text-sm text-muted">{e.setList ? plural(e.sets, "set") : group.length > 1 ? (i < group.length - 1 ? "Then straight on" : "Then rest") : e.restSeconds ? `Rest ${rest(e.restSeconds)}` : "No rest"}</span></span>
              {!e.setList && <span className="figure text-2xl">{e.sets} × {e.reps}</span>}</Link>{e.setList && <Sets item={e} unit={units[e.slug] ?? unit} />}</li>
          ))}</ol></li>)}
        </ol>
      </section>
      <section className="flex flex-col gap-3">
        <h2>Muscles</h2>
        <div className="panel p-edge">
          <ul className="flex flex-col gap-3">{muscles.map((m) => <li key={m}><span className="flex justify-between gap-4"><span>{m}</span><span className="tabular-nums text-muted">{sets[m]} {sets[m] === 1 ? "set" : "sets"}</span></span><span aria-hidden className="mt-1.5 block h-1.5 rounded-full bg-raised"><span className="block h-full rounded-full bg-(--mark)" style={{ width: `${(sets[m] / most) * 100}%` }} /></span></li>)}</ul>
          <p className="mt-4 text-sm text-muted">A muscle that only assists counts as half a set.</p>
        </div>
      </section>
    </div>
  );
}
