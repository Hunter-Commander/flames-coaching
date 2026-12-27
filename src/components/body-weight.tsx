"use client";
import { useState, useTransition } from "react";
import { deleteBodyWeight, logBodyWeight } from "@/lib/actions";
import { fromKg, toKg, type Unit } from "@/lib/units";
import { Icon } from "./icon";
import { ProgressChart } from "./progress-chart";
import { Stat } from "./stat";

type Entry = { id: string; day: string; weight: number };
const show = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en", { day: "numeric", month: "short", timeZone: "UTC" });

export function BodyWeight({ entries, unit }: { entries: Entry[]; unit: Unit }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const last = entries.at(-1);
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <div><h2>Body weight</h2>{last ? <p className="mt-1 flex flex-wrap items-baseline gap-x-2"><Stat>{`${fromKg(last.weight, unit)} ${unit}`}</Stat><span className="whitespace-nowrap text-sm text-muted">{show(last.day)}</span></p> : <p className="mt-1 text-muted">Log it now and then to see the trend.</p>}</div>
        <form className="flex shrink-0 gap-2" onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await logBodyWeight(toKg(Number(text.replace(",", ".")), unit)).catch(() => ({ ok: false as const, error: "Couldn't save. Check your connection." }));
            setError(r.ok ? "" : r.error);
            if (r.ok) setText("");
          });
        }}>
          <input className="field !min-h-11 !w-18 !px-3" id="body-weight" inputMode="decimal" required placeholder={unit} aria-label={`Today's weight in ${unit}`} value={text} onChange={(e) => setText(e.target.value.replace(/[^\d.,]/g, ""))} />
          <button className="btn-quiet !min-h-11 !px-4" disabled={busy}>Log</button>
        </form>
      </div>
      {error && <p role="alert" className="mt-2 text-danger">{error}</p>}
      {entries.length > 1 && <div className="mt-3"><ProgressChart height={160} unit={unit} title="Body weight" points={entries.map((e) => ({ t: Date.parse(e.day), label: show(e.day), value: fromKg(e.weight, unit) }))} /></div>}
      {entries.length > 0 && (
        <details className="-mb-2 mt-1"><summary className="py-2.5 text-muted">All entries</summary>
          <ul className="divide-y divide-line">{[...entries].reverse().map((e) => (
            <li key={e.id} className="flex items-center justify-between"><span>{show(e.day)}</span><span className="flex items-center tabular-nums">{fromKg(e.weight, unit)} {unit}
              <button className="-mr-3 grid size-11 place-items-center text-muted hover:text-danger" aria-label={`Delete ${show(e.day)}`} onClick={() => start(() => deleteBodyWeight(e.id))}><Icon name="trash" className="size-5" /></button></span></li>
          ))}</ul>
        </details>
      )}
    </>
  );
}
