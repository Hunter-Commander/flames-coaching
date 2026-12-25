"use client";
import { useEffect, useRef, useState } from "react";

export type Week = { label: string; minutes: number; volume: number; sets: number };
const metrics = { minutes: "Time", volume: "Volume", sets: "Sets" } as const;

export function WeeklyBars({ weeks, unit }: { weeks: Week[]; unit: string }) {
  const [metric, setMetric] = useState<keyof typeof metrics>("minutes");
  const [active, setActive] = useState<number | null>(null);
  const [width, setWidth] = useState(320);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => { if (e.contentRect.width) setWidth(e.contentRect.width); });
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  const read = (v: number) => metric === "minutes" ? (v >= 60 ? `${Math.floor(v / 60)} h ${v % 60} min` : `${v} min`) : metric === "volume" ? `${v.toLocaleString("en")} ${unit}` : `${v} sets`;
  // Time is drawn in hours so the axis has round ticks.
  const scale = metric === "minutes" ? 60 : 1;
  const top = Math.max(...weeks.map((w) => w[metric] / scale), 1);
  const mag = 10 ** Math.floor(Math.log10(top / 2)), step = [1, 2, 3, 4, 5, 10].map((m) => m * mag).find((s) => s * 2 >= top)!;
  const H = 148, L = 40, B = 24, T = 8, max = step * 2, band = (width - L) / weeks.length, bar = Math.min(24, band - 6);
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const shown = active ?? weeks.length - 1;
  const tick = (v: number) => (v >= 10000 ? `${v / 1000}K` : v.toLocaleString("en")) + (metric === "minutes" && v ? " h" : "");
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <p aria-live="polite"><strong className="figure text-xl">{read(weeks[shown][metric])}</strong> <span className="text-muted">{shown === weeks.length - 1 ? "this week" : `week of ${weeks[shown].label}`}</span></p>
        <div className="flex rounded-xl bg-raised p-1" role="group" aria-label="Show">
          {(Object.keys(metrics) as (keyof typeof metrics)[]).map((m) => <button key={m} className="min-h-10 rounded-lg px-3 text-sm font-semibold text-muted transition-colors hover:text-ink aria-pressed:bg-ink aria-pressed:text-bg" aria-pressed={m === metric} onClick={() => setMetric(m)}>{metrics[m]}</button>)}
        </div>
      </div>
      <div ref={box} className="mt-3">
        <svg width="100%" height={H} role="group" aria-label={`${metrics[metric]} per week, last ${weeks.length} weeks`} onPointerLeave={() => setActive(null)}>
          {[0, step, max].map((v) => <g key={v}><line x1={L} x2={width} y1={y(v)} y2={y(v)} stroke="var(--line)" /><text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize={12} fill="var(--muted)">{tick(v)}</text></g>)}
          {weeks.map((w, i) => {
            const v = w[metric] / scale, x = L + band * i + (band - bar) / 2, h = y(0) - y(v), r = Math.min(4, h);
            return (
              <g key={w.label} tabIndex={0} role="img" aria-label={`Week of ${w.label}: ${read(w[metric])}`} onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)} className="outline-none">
                <rect x={L + band * i} y={0} width={band} height={H - B} fill={active === i ? "var(--raised)" : "transparent"} rx={4} />
                {h > 0 && <path d={`M${x} ${y(0)}V${y(v) + r}Q${x} ${y(v)} ${x + r} ${y(v)}H${x + bar - r}Q${x + bar} ${y(v)} ${x + bar} ${y(v) + r}V${y(0)}Z`} fill="var(--mark)" />}
                {(i === 0 || i === weeks.length - 1 || i === Math.floor(weeks.length / 2)) && <text x={i === 0 ? L : i === weeks.length - 1 ? width : x + bar / 2} y={H - 6} fontSize={12} fill="var(--muted)" textAnchor={i === 0 ? "start" : i === weeks.length - 1 ? "end" : "middle"}>{w.label}</text>}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
