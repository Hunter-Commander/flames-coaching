"use client";
import { useState } from "react";
import { addFoods } from "@/lib/food-actions";
import { mealNames, total, whole, type Macros, type Meal } from "@/lib/food";
import type { PlanMeal, PlanOption } from "@/lib/meal-plan";
import { writePicks, type Picks } from "@/lib/picks";
import { useRun } from "@/lib/use-run";
import { Icon } from "./icon";

type Props = { day: string; plan: PlanMeal[]; goal: Macros; logged: string[] };

const inLog = (logged: string[], meal: Meal, o: PlanOption) => o.items.every((i) => logged.includes(`${meal} ${i.key}`));

/** A day of meals sized to someone's targets. Each can be swapped or put in the food log. Only the next one to log has the white button. */
export function MealPlan({ day, plan, goal, logged }: Props) {
  const [picks, setPicks] = useState<Picks>(() => Object.fromEntries(plan.map((m) => [m.meal, m.pick])));
  const chosen = plan.map((m) => m.options.find((o) => o.id === picks[m.meal])!), sum = total(chosen), next = chosen.findIndex((o, k) => !inLog(logged, plan[k].meal, o)), short = Math.round(goal.protein - sum.protein);
  function swap({ meal, options }: PlanMeal) {
    const at = options.findIndex((o) => o.id === picks[meal]), next = { ...picks, [meal]: options[(at + 1) % options.length].id };
    setPicks(next);
    document.cookie = `meals=${writePicks(day, next)}; path=/; max-age=604800; samesite=lax`;
  }
  return (
    <>
      <section aria-label="This plan" className="stage flex flex-col gap-4 p-edge">
        <p className="flex items-baseline gap-2"><strong className="figure text-5xl">{whole(sum.kcal)}</strong><span className="text-muted">of {whole(goal.kcal)} kcal</span></p>
        <dl className="grid grid-cols-3 divide-x divide-line text-center">{(["protein", "carbs", "fat"] as const).map((k) => <div key={k}><dd className="figure text-2xl">{whole(sum[k])} g</dd><dt className="mt-1 text-sm text-muted"><span className="capitalize">{k}</span> <span className="block">of {whole(goal[k])} g</span></dt></div>)}</dl>
        {short > goal.protein * 0.1 && <p>This is {short} g under your protein target. Swapping a meal can close the gap.</p>}
      </section>
      <div className="grid items-start gap-4 lg:grid-cols-2 lg:gap-6">{plan.map((m, k) => <MealCard key={m.meal} day={day} meal={m.meal} now={chosen[k]} lead={k === next} added={inLog(logged, m.meal, chosen[k])} swap={m.options.length > 1 ? () => swap(m) : undefined} />)}</div>
    </>
  );
}

function MealCard({ day, meal, now, lead, added, swap }: { day: string; meal: Meal; now: PlanOption; lead: boolean; added: boolean; swap?: () => void }) {
  const { busy, run, error } = useRun(), name = mealNames[meal].toLowerCase();
  return (
    <section aria-label={mealNames[meal]} className="panel flex flex-col gap-4 p-edge">
      <div aria-live="polite">
        <p className="flex justify-between gap-3 text-sm text-muted"><span>{mealNames[meal]}</span><span className="tabular-nums">{whole(now.kcal)} kcal, {whole(now.protein)} g protein</span></p>
        <h2 className="mt-1">{now.name}</h2>
      </div>
      <ul className="divide-y divide-line">{now.items.map((i) => <li key={i.key} className="flex justify-between gap-4 py-2"><span className="min-w-0">{i.name}</span><span className="shrink-0 tabular-nums">{i.amount}</span></li>)}</ul>
      <p className="text-sm">{now.how}</p>
      {error}
      <div className="flex gap-pair">
        {swap && <button type="button" className="btn-quiet" disabled={busy} aria-label={`Swap ${name}`} onClick={swap}>Swap</button>}
        <button type="button" className={`${lead ? "btn-primary" : "btn-quiet"} flex-1 !px-3`} disabled={busy || added} onClick={() => run(() => addFoods({ day, meal }, now.items.map((i) => ({ key: i.key, n: i.grams, unit: "g" }))))}>
          {added ? <><Icon name="check" />In your food log</> : busy ? "Adding…" : `Add to ${name}`}
        </button>
      </div>
    </section>
  );
}
