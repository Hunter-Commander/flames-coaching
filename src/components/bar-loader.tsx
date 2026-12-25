"use client";
import { useState } from "react";
import { BAR, type Unit } from "@/lib/units";
import { Barbell, describePlates } from "./barbell";

export function BarLoader() {
  const [unit, setUnit] = useState<Unit>("kg");
  const [total, setTotal] = useState(142.5);
  const step = unit === "kg" ? 2.5 : 5, max = unit === "kg" ? 260 : 585;
  const swap = () => {
    const next = unit === "kg" ? "lb" : "kg";
    setUnit(next);
    setTotal(next === "lb" ? 315 : 142.5);
  };
  return (
    <div className="flex flex-col gap-5">
      <Barbell total={total} unit={unit} className="h-auto w-full" />
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div>
          <p className="font-display text-6xl font-semibold leading-none tabular-nums">
            {total}<button onClick={swap} className="ml-2 text-3xl text-muted underline decoration-dotted underline-offset-4"
              aria-label={`Showing ${unit}. Switch units`}>{unit}</button>
          </p>
          <p className="mt-2 text-muted" aria-live="polite">{describePlates(total, unit)}</p>
        </div>
        <label className="min-w-52 flex-1">
          <span className="mb-2 block text-sm text-muted">Load the bar</span>
          <input type="range" min={BAR[unit]} max={max} step={step} value={total}
            onChange={(e) => setTotal(+e.target.value)} className="h-8 w-full accent-accent" />
        </label>
      </div>
    </div>
  );
}
