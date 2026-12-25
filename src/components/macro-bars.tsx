import { whole, type Macros } from "@/lib/food";
import { Ring } from "./ring";

/** Calories in a ring, with a bar for each macro beside it. */
export function DayTotals({ eaten, target }: { eaten: Macros; target: Macros | null }) {
  const left = target ? target.kcal - eaten.kcal : 0;
  const macros = ["protein", "carbs", "fat"] as const;
  if (!target) return (
    <div className="flex flex-col gap-4 text-center">
      <p><strong className="figure text-6xl">{whole(eaten.kcal)}</strong> <span className="text-muted">kcal eaten</span></p>
      <dl className="grid grid-cols-3 gap-4">{macros.map((m) => <div key={m}><dt className="text-sm capitalize text-muted">{m}</dt><dd className="font-semibold tabular-nums">{whole(eaten[m])} g</dd></div>)}</dl>
    </div>
  );
  return (
    <div className="flex items-center gap-3 min-[360px]:gap-4 sm:gap-6">
      <div className="flex shrink-0 flex-col items-center gap-2">
        <Ring value={eaten.kcal / target.kcal} size={148} stroke={10}>
          <span className="text-center"><strong className="figure block text-4xl min-[360px]:text-[2.75rem]">{whole(Math.abs(left))}</strong><span className="block text-sm leading-tight text-muted">{left >= 0 ? "kcal left" : "kcal over"}</span></span>
        </Ring>
        <p className="text-sm tabular-nums text-muted"><span className="sr-only">Eaten </span><strong className="font-semibold text-ink">{whole(eaten.kcal)}</strong> / <span className="sr-only">target </span><span>{whole(target.kcal)}</span></p>
      </div>
      <dl className="flex min-w-0 flex-1 flex-col gap-3">
        {macros.map((m) => (
          <div key={m} className="flex flex-wrap justify-between gap-x-2 gap-y-1.5 max-[359px]:text-sm">
            <dt className="capitalize">{m}</dt>
            <dd className="tabular-nums max-[359px]:w-full"><strong className="font-semibold">{whole(eaten[m])}</strong><span className="text-muted">{` / ${whole(target[m])} g`}</span></dd>
            <dd aria-hidden className="h-1.5 w-full overflow-hidden rounded-full bg-raised"><div className="h-full rounded-full bg-[var(--mark)]" style={{ width: `${Math.min(100, target[m] ? (eaten[m] / target[m]) * 100 : 0)}%` }} /></dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
