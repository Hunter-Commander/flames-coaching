"use client";
import { useState } from "react";
import { ProgressChart } from "./progress-chart";

type Metric = { name: string; unit: string; points: { t: number; label: string; value: number }[] };
/** One chart with buttons to switch what it measures. */
export function MetricChart({ metrics }: { metrics: Metric[] }) {
  const [on, setOn] = useState(0);
  const m = metrics[on];
  return (
    <>
      <p className="mb-3 font-semibold">{m.name}</p>
      <ProgressChart key={m.name} points={m.points} unit={m.unit} title={m.name} />
      {metrics.length > 1 && <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Show">{metrics.map((x, i) => <button key={x.name} className="chip !min-h-10 !px-3.5 text-sm !bg-transparent aria-pressed:!bg-pill aria-pressed:!text-ink" aria-pressed={i === on} onClick={() => setOn(i)}>{x.name}</button>)}</div>}
    </>
  );
}
