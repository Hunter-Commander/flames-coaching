"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./icon";

type Filters = { q: string; muscle: string; equipment: string; demo: boolean };

/** Results update as you type or tap. There is no search button to press. */
export function ExerciseFilters({ initial, muscles, equipment }: { initial: Filters; muscles: string[]; equipment: string[] }) {
  const router = useRouter();
  const [f, setF] = useState(initial);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const change = (patch: Partial<Filters>, wait = 0) => {
    const next = { ...f, ...patch };
    setF(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const p = new URLSearchParams();
      for (const k of ["q", "muscle", "equipment"] as const) if (next[k]) p.set(k, next[k]);
      if (next.demo) p.set("demo", "1");
      router.replace(`/exercises${p.size ? `?${p}` : ""}`, { scroll: false });
    }, wait);
  };
  return (
    <form role="search" className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); (document.activeElement as HTMLElement)?.blur(); }}>
      <label className="relative block">
        <Icon name="search" className="pointer-events-none absolute left-4 top-3 size-6 text-muted" />
        <input className="field !pl-12 !pr-12" type="search" enterKeyHint="search" value={f.q} onChange={(e) => change({ q: e.target.value }, 200)}
          placeholder="Search 711 exercises" aria-label="Search by name" />
        {f.q && <button type="button" aria-label="Clear search" className="absolute right-0 top-0 grid size-12 place-items-center text-muted hover:text-ink" onClick={() => change({ q: "" })}><Icon name="close" className="size-5" /></button>}
      </label>
      <div className="chips" role="group" aria-label="Muscle">
        {["", ...muscles].map((m) => (
          <button key={m} type="button" className="chip" aria-current={f.muscle === m} onClick={() => change({ muscle: m })}>{m || "All muscles"}</button>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <select className="field flex-1 sm:max-w-60" value={f.equipment} onChange={(e) => change({ equipment: e.target.value })} aria-label="Equipment">
          <option value="">Any equipment</option>{equipment.map((m) => <option key={m}>{m}</option>)}
        </select>
        <button type="button" className="chip !min-h-12" aria-current={f.demo} aria-pressed={f.demo} onClick={() => change({ demo: !f.demo })}>With video</button>
      </div>
    </form>
  );
}
