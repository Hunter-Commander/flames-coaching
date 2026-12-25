"use client";
import { useEffect, useRef, useState } from "react";

type Point = { t: number; label: string; value: number };

export function ProgressChart({ points, unit, title, height: H = 220 }: { points: Point[]; unit: string; title: string; height?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState<number | null>(null);
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => { if (e.contentRect.width) setWidth(e.contentRect.width); });
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);

  const L = 48, R = 76, T = 16, B = 28;
  const values = points.map((p) => p.value);
  const lo = Math.min(...values), hi = Math.max(...values);
  const raw = Math.max(hi - lo, hi * 0.05, 1) / 3;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
  const min = Math.max(0, Math.floor(lo / step) * step), max = Math.max(Math.ceil(hi / step) * step, min + step);
  const ticks = Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => min + i * step);
  const t0 = points[0].t, span = points.at(-1)!.t - t0 || 1;
  const x = (p: Point) => L + ((p.t - t0) / span) * (width - L - R);
  const y = (v: number) => T + (1 - (v - min) / (max - min)) * (H - T - B);
  const last = points.at(-1)!;
  const shown = active === null ? null : points[active];
  const fmt = (n: number) => n.toLocaleString("en", { maximumFractionDigits: 1 });

  const nearest = (px: number) =>
    points.reduce((best, p, i) => (Math.abs(x(p) - px) < Math.abs(x(points[best]) - px) ? i : best), 0);

  return (
    <div ref={box} className="relative">
      <svg width="100%" height={H} role="img" tabIndex={0} className="touch-pan-y"
        aria-label={`${title}: ${fmt(points[0].value)} to ${fmt(last.value)} ${unit} over ${points.length} workouts. Use the arrow keys to read each one.`}
        onPointerMove={(e) => setActive(nearest(e.clientX - box.current!.getBoundingClientRect().left))}
        onPointerLeave={() => setActive(null)} onBlur={() => setActive(null)} onFocus={() => setActive((a) => a ?? points.length - 1)}
        onKeyDown={(e) => {
          const by = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
          if (!by) return;
          e.preventDefault();
          setActive((a) => Math.min(points.length - 1, Math.max(0, (a ?? points.length - 1) + by)));
        }}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={width - R} y1={y(v)} y2={y(v)} stroke="var(--line)" />
            <text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize={12} fill="var(--muted)">{fmt(v)}</text>
          </g>
        ))}
        <text x={L} y={H - 6} fontSize={12} fill="var(--muted)">{points[0].label}</text>
        <text x={width - R} y={H - 6} fontSize={12} textAnchor="end" fill="var(--muted)">{last.label}</text>
        {shown && <line x1={x(shown)} x2={x(shown)} y1={T} y2={H - B} stroke="var(--muted)" />}
        <polygon points={`${x(points[0])},${H - B} ${points.map((p) => `${x(p)},${y(p.value)}`).join(" ")} ${x(last)},${H - B}`} fill="var(--mark)" fillOpacity={0.12} />
        <polyline points={points.map((p) => `${x(p)},${y(p.value)}`).join(" ")} fill="none" stroke="var(--mark)"
          strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {[last, ...(shown ? [shown] : [])].map((p, i) => (
          <circle key={i} cx={x(p)} cy={y(p.value)} r={5} fill="var(--mark)" stroke="var(--surface)" strokeWidth={2} />
        ))}
        <text x={x(last) + 10} y={y(last.value) + 4} fontSize={13} fontWeight={600} fill="var(--ink)">{fmt(last.value)} {unit}</text>
      </svg>
      {shown && (
        <div className="pointer-events-none absolute top-0 whitespace-nowrap rounded-md border border-line bg-raised px-2.5 py-1.5 text-sm shadow"
          style={{ left: Math.min(Math.max(x(shown), 60), width - 60), transform: "translateX(-50%)" }}>
          <strong className="font-semibold">{fmt(shown.value)} {unit}</strong> <span className="text-muted">{shown.label}</span>
        </div>
      )}
    </div>
  );
}
