"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { finishWorkout, lastSetsFor, saveSets, type SetInput } from "@/lib/actions";
import type { ExerciseSummary } from "@/lib/exercises";
import { BAR, fromKg, toKg, type Unit } from "@/lib/units";
import { Barbell, describePlates } from "./barbell";
import { ExercisePicker } from "./exercise-picker";

type StoredSet = { weight: number; reps: number; restSeconds: number; done: boolean };
type LastSet = { weight: number; reps: number };
// Weight and reps are kept as typed text, so half-finished input like "62." isn't mangled.
type Row = { key: string; weight: string; reps: string; restSeconds: number; done: boolean };
type Entry = { key: string; exercise: ExerciseSummary; last: LastSet[]; rows: Row[] };
type Props = { id: string; name: string; startedAt: number; unit: Unit; initial: { exercise: ExerciseSummary; last: LastSet[]; sets: StoredSet[] }[] };

const number = (text: string) => {
  const n = Number(text.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const usesBarbell = (e: ExerciseSummary) => e.equipment.includes("Barbell") && !/\bez\b|landmine/i.test(e.name);

export function WorkoutLogger({ id, name, startedAt, unit, initial }: Props) {
  const router = useRouter();
  const weightText = (kg: number) => (kg ? String(fromKg(kg, unit)) : "");
  const [entries, setEntries] = useState<Entry[]>(() => initial.map((g, i) => ({
    key: String(i), exercise: g.exercise, last: g.last,
    rows: g.sets.map((s, j) => ({
      key: `${i}-${j}`, weight: weightText(s.weight), reps: s.reps ? String(s.reps) : "", restSeconds: s.restSeconds, done: s.done,
    })),
  })));
  const [status, setStatus] = useState<"saved" | "saving" | "failed">("saved");
  const [error, setError] = useState("");
  const [finishing, setFinishing] = useState(false);
  const [rest, setRest] = useState<{ end: number; total: number } | null>(null);
  const [now, setNow] = useState<number | null>(null);

  const latest = useRef(entries);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const version = useRef(0);
  const closed = useRef(false);

  const payload = useCallback((): SetInput[] => latest.current.flatMap((e, exercisePosition) => e.rows.map((r, position) => ({
    slug: e.exercise.slug, exercisePosition, position, weight: toKg(number(r.weight), unit),
    reps: Math.round(number(r.reps)), restSeconds: r.restSeconds, done: r.done,
  }))), [unit]);

  const save = useCallback(async () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    if (closed.current) return;
    const mine = version.current;
    setStatus("saving");
    const result = await saveSets(id, payload()).catch(() => ({ ok: false as const, error: "You seem to be offline." }));
    if (mine !== version.current) return; // Newer changes are already on their way.
    setStatus(result.ok ? "saved" : "failed");
    setError(result.ok ? "" : result.error);
  }, [id, payload]);

  const change = (update: (all: Entry[]) => Entry[], delay = 600) => {
    latest.current = update(latest.current);
    setEntries(latest.current);
    version.current++;
    setStatus("saving");
    clearTimeout(timer.current);
    timer.current = setTimeout(save, delay);
  };
  const patchRows = (key: string, update: (rows: Row[]) => Row[], delay?: number) =>
    change((all) => all.map((e) => (e.key === key ? { ...e, rows: update(e.rows) } : e)).filter((e) => e.rows.length), delay);
  const patchRow = (key: string, row: string, patch: Partial<Row>, delay?: number) =>
    patchRows(key, (rows) => rows.map((r) => (r.key === row ? { ...r, ...patch } : r)), delay);

  // Save straight away when the app goes to the background, and again when back online.
  useEffect(() => {
    const flush = () => { if (timer.current) save(); };
    const onHide = () => { if (document.visibilityState === "hidden") flush(); };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("online", save);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("online", save);
      flush();
    };
  }, [save]);

  useEffect(() => {
    if (status === "saved") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [status]);

  useEffect(() => {
    setNow(Date.now());
    const tick = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(tick);
  }, []);

  const left = rest && now ? Math.ceil((rest.end - now) / 1000) : 0;
  useEffect(() => {
    if (rest && left <= 0 && now) {
      setRest(null);
      navigator.vibrate?.([200, 100, 200]);
    }
  }, [rest, left, now]);

  function toggle(entry: Entry, row: Row) {
    if (!row.done && !Math.round(number(row.reps))) return setError("Enter the reps before ticking the set.");
    setError("");
    patchRow(entry.key, row.key, { done: !row.done }, 0);
    if (row.done || !row.restSeconds) return setRest(null);
    const at = Date.now();
    setNow(at);
    setRest({ end: at + row.restSeconds * 1000, total: row.restSeconds });
  }

  async function add(exercise: ExerciseSummary) {
    const last = await lastSetsFor(exercise.slug).catch(() => []);
    const from = last.length ? last : [{ weight: 0, reps: 10 }, { weight: 0, reps: 10 }, { weight: 0, reps: 10 }];
    change((all) => [...all, {
      key: crypto.randomUUID(), exercise, last,
      rows: from.map((s) => ({ key: crypto.randomUUID(), weight: weightText(s.weight), reps: String(s.reps), restSeconds: 90, done: false })),
    }], 0);
  }

  async function finish() {
    const sets = payload(), open = sets.filter((s) => !s.done).length;
    if (sets.some((s) => s.done) && open && !confirm(`${open} ${open === 1 ? "set isn't" : "sets aren't"} ticked and won't be kept. Finish anyway?`)) return;
    clearTimeout(timer.current);
    timer.current = undefined;
    setFinishing(true);
    const result = await finishWorkout(id, sets).catch(() => ({ ok: false as const, error: "Couldn't reach the server. Your sets are still here, so try again." }));
    if (result.ok) {
      closed.current = true;
      setStatus("saved");
      router.refresh();
      window.scrollTo(0, 0);
    } else { setError(result.error); setFinishing(false); if (status === "saving") save(); }
  }

  const elapsed = now ? Math.max(0, Math.floor((now - startedAt) / 60000)) : 0;
  return (
    <div className="-mt-2 flex flex-col gap-4 sm:gap-6">
      <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-4 border-b border-line bg-bg px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] sm:-mx-8 sm:px-8">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="truncate !text-2xl sm:!text-4xl">{name}</h1>
          <p className="text-sm text-muted sm:text-base">{elapsed} min · <span role="status">{status === "saved" ? "All sets saved" : status === "saving" ? "Saving…" : "Not saved"}</span></p>
        </div>
        <button className="btn-primary shrink-0" onClick={finish} disabled={finishing}>{finishing ? "Finishing…" : "Finish workout"}</button>
      </div>
      {error && (
        <div role="alert" className="panel flex items-center justify-between gap-4 border border-danger p-4">
          <p>{error}</p>
          {status === "failed" && <button className="btn-quiet" onClick={save}>Save again</button>}
        </div>
      )}

      {entries.length === 0 && <p className="panel p-5">Add your first exercise to begin.</p>}
      {entries.map((entry) => {
        const next = entry.rows.find((r) => !r.done);
        const load = next ? number(next.weight) : 0;
        return (
          <section key={entry.key} className="panel p-4 sm:p-5" aria-label={entry.exercise.name}>
            <h2><Link href={`/exercises/${entry.exercise.slug}`} className="hover:underline">{entry.exercise.name}</Link></h2>
            {entry.last.length > 0 && (
              <p className="mt-1 text-sm tabular-nums text-muted">
                Last time: {entry.last.map((s) => (s.weight ? `${fromKg(s.weight, unit)} × ${s.reps}` : s.reps)).join(", ")}
              </p>
            )}
            {usesBarbell(entry.exercise) && load >= BAR[unit] && (
              <div className="mt-3 flex items-center gap-4 rounded-md bg-sunken px-3 py-2">
                <Barbell total={load} unit={unit} side className="h-14 w-auto" />
                <p className="text-sm"><span className="font-medium">Next: {load} {unit}</span><br /><span className="text-muted">{describePlates(load, unit)}</span></p>
              </div>
            )}
            <div className="mt-4 grid grid-cols-[1.5rem_1fr_1fr_4rem] items-center gap-2 text-sm text-muted" aria-hidden>
              <span>Set</span><span className="text-center">{unit}</span><span className="text-center">Reps</span><span className="text-center">Done</span>
            </div>
            <ol>
              {entry.rows.map((r, i) => (
                <li key={r.key} className={`-mx-2 mt-1 grid grid-cols-[1.5rem_1fr_1fr_4rem] items-center gap-2 rounded-md px-2 py-1 ${r.done ? "bg-done-bg" : ""}`}>
                  <span className="tabular-nums text-muted">{i + 1}</span>
                  <input className="field h-13 text-center !text-xl font-medium tabular-nums" inputMode="decimal" value={r.weight} placeholder="0" maxLength={7}
                    aria-label={`Set ${i + 1} weight in ${unit}`} onFocus={(e) => e.target.select()}
                    onChange={(e) => patchRow(entry.key, r.key, { weight: e.target.value.replace(/[^\d.,]/g, "") })} />
                  <input className="field h-13 text-center !text-xl font-medium tabular-nums" inputMode="numeric" value={r.reps} placeholder="0" maxLength={3}
                    aria-label={`Set ${i + 1} reps`} onFocus={(e) => e.target.select()}
                    onChange={(e) => patchRow(entry.key, r.key, { reps: e.target.value.replace(/\D/g, "") })} />
                  <button role="checkbox" aria-checked={r.done} aria-label={`Set ${i + 1} done`} onClick={() => toggle(entry, r)}
                    className={`grid h-13 place-items-center rounded-md border-2 text-2xl ${r.done ? "border-done bg-done text-surface" : "border-line hover:border-done"}`}>
                    {r.done ? "✓" : ""}
                  </button>
                </li>
              ))}
            </ol>
            <div className="mt-3 flex gap-2">
              <button className="btn-quiet flex-1 sm:flex-none" onClick={() => patchRows(entry.key, (rows) => [...rows, { ...rows[rows.length - 1], key: crypto.randomUUID(), done: false }])}>
                Add set
              </button>
              {/* Kept away from the tick boxes so it isn't hit by accident. */}
              <button className="btn-text" onClick={() => patchRows(entry.key, (rows) => rows.slice(0, -1))}
                aria-label={entry.rows.length > 1 ? `Remove set ${entry.rows.length}` : `Remove ${entry.exercise.name}`}>
                {entry.rows.length > 1 ? "Remove set" : "Remove exercise"}
              </button>
            </div>
          </section>
        );
      })}
      <ExercisePicker onPick={add} />

      {rest && left > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 sm:bottom-6">
          <div className="mx-auto flex max-w-md items-center gap-3 overflow-hidden bg-ink px-4 py-2 text-bg sm:rounded-lg">
            <p className="flex-1" role="timer">Rest <span className="ml-2 font-display text-3xl font-semibold tabular-nums">{clock(left)}</span></p>
            <button className="min-h-11 px-3 font-medium" onClick={() => setRest({ ...rest, end: rest.end + 15000 })}>+15 s</button>
            <button className="min-h-11 px-3 font-medium" onClick={() => setRest(null)}>Skip</button>
          </div>
        </div>
      )}
    </div>
  );
}
