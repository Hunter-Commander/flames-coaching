"use client";
import { useEffect, useRef, useState } from "react";
import type { ExerciseSummary } from "@/lib/exercises";
import { Thumb } from "./thumb";

const muscles = ["Chest", "Back", "Shoulders", "Biceps", "Triceps", "Core", "Quadriceps", "Hamstrings", "Glutes", "Calves"];

export function ExercisePicker({ onPick, start = "", label = "Add exercise", className = "btn-quiet w-full sm:w-auto sm:self-start" }: {
  onPick: (e: ExerciseSummary) => void; start?: string; label?: React.ReactNode; className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState(start);
  const [muscle, setMuscle] = useState("");
  const [close, setClose] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const [results, setResults] = useState<ExerciseSummary[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/exercises?${new URLSearchParams({ v: "2", q, ...(muscle && { muscle }) })}`, { signal: stop.signal });
        if (!res.ok) throw new Error();
        setResults(await res.json());
        setClose(res.headers.has("X-Closest"));
        setFailed(false);
        list.current?.scrollTo(0, 0);
      } catch { if (!stop.signal.aborted) setFailed(true); }
    }, 150);
    return () => { clearTimeout(timer); stop.abort(); };
  }, [q, muscle, open]);

  return (
    <>
      <button type="button" className={className} onClick={() => { setOpen(true); dialog.current?.showModal(); }}>
        {label}
      </button>
      <dialog ref={dialog} onClose={() => { setOpen(false); setQ(start); setMuscle(""); }} aria-label="Add exercise"
        onClick={(e) => { if (e.target === dialog.current) dialog.current?.close(); }}
        className="m-0 h-dvh max-h-none w-full max-w-none sm:m-auto sm:h-[80dvh] sm:w-[36rem] sm:rounded-3xl float text-ink">
        <div className="flex h-full flex-col">
          <div className="flex gap-3 border-b border-line p-3 pt-[calc(0.75rem+env(safe-area-inset-top))] sm:p-4">
            <input className="field" type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)}
              placeholder="Name, muscle or grip" aria-label="Search exercises" />
            <button type="button" className="btn-text" onClick={() => dialog.current?.close()}>Close</button>
          </div>
          <div className="chips shrink-0 border-b border-line !mx-0 !px-3 !py-3 sm:!px-4" role="group" aria-label="Muscle">
            {["", ...muscles].map((m) => <button key={m} type="button" className="chip" aria-pressed={muscle === m} aria-current={muscle === m} onClick={() => setMuscle(m)}>{m || "All"}</button>)}
          </div>
          <div ref={list} className="flex-1 overflow-y-auto">
            {failed && <p role="alert" className="p-4 text-danger">Search isn&apos;t responding. Check your connection and type again.</p>}
            {results?.length === 0 && <p className="p-4 text-muted">No exercise matches “{q}”{muscle && ` for ${muscle.toLowerCase()}`}. Try a muscle, like “chest”.</p>}
            {close && !!results?.length && <p role="status" className="px-4 pt-4 text-muted">Nothing matches every word. These are the closest.</p>}
            <ul className="divide-y divide-line">
              {results?.map((e) => (
                <li key={e.slug}>
                  <button type="button" className="flex w-full items-center gap-4 px-4 py-3 text-left hover:bg-raised"
                    onClick={() => { onPick(e); dialog.current?.close(); }}>
                    <Thumb exercise={e} />
                    <span><span className="block font-medium">{e.name}</span><span className="text-sm text-muted">{[...e.muscles, ...e.equipment].join(", ")}</span></span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </dialog>
    </>
  );
}
