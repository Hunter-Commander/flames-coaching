import { whole, type Macros } from "@/lib/food";
import { Ring } from "./ring";

/** Calories in a ring, with a bar for each macro. */
export function DayTotals({ eaten, target }: { eaten: Macros; target: Macros | null }) {
  const left = target ? target.kcal - eaten.kcal : 0;
  return (
    <div className="grid items-center gap-6 sm:grid-cols-2">
      {target ? (
        <div className="flex items-center justify-center gap-6">
          <Ring value={eaten.kcal / target.kcal} size={148} stroke={11}>
            <span className="text-center"><strong className="figure block text-3xl">{whole(Math.abs(left))}</strong><span className="text-sm text-muted">{left >= 0 ? "kcal left" : "kcal over"}</span></span>
          </Ring>
          <dl className="flex flex-col gap-3">
            <div><dt className="text-sm text-muted">Eaten</dt><dd className="figure text-xl">{whole(eaten.kcal)}</dd></div>
            <div><dt className="text-sm text-muted">Target</dt><dd className="figure text-xl">{whole(target.kcal)}</dd></div>
          </dl>
        </div>
      ) : <p className="text-center"><strong className="figure text-5xl">{whole(eaten.kcal)}</strong> <span className="text-muted">kcal eaten</span></p>}
      <dl className={`grid gap-4 ${target ? "grid-cols-3 sm:grid-cols-1" : "grid-cols-3"}`}>
        {(["protein", "carbs", "fat"] as const).map((m) => (
          <div key={m} className={target ? "" : "text-center"}>
            <dt className="text-sm capitalize text-muted">{m}</dt>
            <dd className="tabular-nums"><strong className="font-semibold">{whole(eaten[m])}</strong><span className="text-muted">{target ? ` / ${whole(target[m])} g` : " g"}</span></dd>
            {target && <dd aria-hidden className="mt-1.5 h-2 overflow-hidden rounded-full bg-raised"><div className="h-2 rounded-full bg-[var(--mark)]" style={{ width: `${Math.min(100, target[m] ? (eaten[m] / target[m]) * 100 : 0)}%` }} /></dd>}
          </div>
        ))}
      </dl>
    </div>
  );
}
