"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { finishWorkout, lastSetsFor, saveSets, type SetInput } from "@/lib/actions";
import type { ExerciseSummary } from "@/lib/exercises";
import { isRecord, suggestWeight, type Best } from "@/lib/stats";
import { BAR, estimateMax, fromKg, toKg, type Unit } from "@/lib/units";
import { Barbell, describePlates } from "./barbell";
import { ExercisePicker } from "./exercise-picker";
import { Icon } from "./icon";
import { Ring } from "./ring";
import { ConfirmSheet } from "./submit";

type StoredSet = { weight: number; reps: number; restSeconds: number; done: boolean };
type LastSet = { weight: number; reps: number };
// Weight and reps are kept as typed text, so half-finished input like "62." isn't mangled.
type Row = { key: string; weight: string; reps: string; restSeconds: number; done: boolean };
type Entry = { key: string; exercise: ExerciseSummary; last: LastSet[]; best?: Best; target?: number; rows: Row[] };
type Props = { id: string; name: string; startedAt: number; unit: Unit; initial: { exercise: ExerciseSummary; last: LastSet[]; best?: Best; target?: number; sets: StoredSet[] }[] };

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
    key: String(i), exercise: g.exercise, last: g.last, best: g.best, target: g.target,
    rows: g.sets.map((s, j) => ({
      key: `${i}-${j}`, weight: weightText(s.weight), reps: s.reps ? String(s.reps) : "", restSeconds: s.restSeconds, done: s.done,
    })),
  })));
  const [status, setStatus] = useState<"saved" | "saving" | "failed">("saved");
  const [error, setError] = useState("");
  const [finishing, setFinishing] = useState(false);
  const [rest, setRest] = useState<{ end: number; total: number } | null>(null);
  const [now, setNow] = useState<number | null>(null);

  // The set being worked on. Null means "the next one that isn't done".
  const [picked, setPicked] = useState<string | null>(null);
  const [record, setRecord] = useState<string | null>(null);
  const finishSheet = useRef<HTMLDialogElement>(null);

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

  // Keep the screen on while training, where the browser allows it.
  useEffect(() => {
    let lock: { release(): Promise<void> } | undefined, gone = false;
    const hold = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock?.request("screen").then((l) => { if (gone) l.release(); else lock = l; }).catch(() => {});
    };
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => { gone = true; document.removeEventListener("visibilitychange", hold); lock?.release().catch(() => {}); };
  }, []);

  const left = rest && now ? Math.ceil((rest.end - now) / 1000) : 0;
  useEffect(() => {
    if (rest && left <= 0 && now) {
      setRest(null);
      navigator.vibrate?.([200, 100, 200]);
    }
  }, [rest, left, now]);

  function complete(entry: Entry, row: Row) {
    const reps = Math.round(number(row.reps));
    if (!reps) return setError("Enter the reps before completing the set.");
    setError("");
    patchRow(entry.key, row.key, { done: true }, 0);
    // Stay on this exercise while it has sets left, then move to the next open one.
    const after = entry.rows.find((r) => !r.done && r.key !== row.key);
    setPicked(after?.key ?? null);
    const set = { weight: toKg(number(row.weight), unit), reps };
    const earlier = entry.rows.filter((r) => r.done && r.key !== row.key).map((r) => ({ weight: toKg(number(r.weight), unit), reps: number(r.reps) }));
    const beatsToday = earlier.every((e) => isRecord(set, { max: estimateMax(e.weight, e.reps), reps: e.reps }));
    if (isRecord(set, entry.best) && beatsToday) { setRecord(`${entry.exercise.name}: ${label(row)}`); navigator.vibrate?.([60, 40, 60]); } else setRecord(null);
    if (!row.restSeconds) return setRest(null);
    const at = Date.now();
    setNow(at);
    setRest({ end: at + row.restSeconds * 1000, total: row.restSeconds });
  }

  const step = (entry: Entry, row: Row, field: "weight" | "reps", by: number) => {
    const next = Math.max(0, Math.round((number(row[field]) + by) * 100) / 100);
    patchRow(entry.key, row.key, { [field]: next ? String(next) : "" });
  };
  const label = (row: Row) => (number(row.weight) ? `${number(row.weight)} ${unit} × ${number(row.reps)}` : `${number(row.reps)} reps`);

  async function add(exercise: ExerciseSummary) {
    const last = await lastSetsFor(exercise.slug).catch(() => []);
    const from = last.length ? last : [{ weight: 0, reps: 10 }, { weight: 0, reps: 10 }, { weight: 0, reps: 10 }];
    change((all) => [...all, {
      key: crypto.randomUUID(), exercise, last,
      rows: from.map((s) => ({ key: crypto.randomUUID(), weight: weightText(s.weight), reps: String(s.reps), restSeconds: 90, done: false })),
    }], 0);
  }

  async function finish(sure = false) {
    const sets = payload();
    if (!sure && sets.some((s) => s.done) && sets.some((s) => !s.done)) return finishSheet.current?.showModal();
    finishSheet.current?.close();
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
  const all = entries.flatMap((entry) => entry.rows.map((row) => ({ entry, row })));
  const doneCount = all.filter((x) => x.row.done).length, open = all.length - doneCount;
  const current = all.find((x) => x.row.key === picked) ?? all.find((x) => !x.row.done);
  const currentKey = current?.row.key;
  const shownKey = useRef(currentKey);
  // Bring the next set to the top of the screen, clear of the rest timer.
  useEffect(() => {
    if (currentKey === shownKey.current) return;
    shownKey.current = currentKey;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("current-set")?.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
  }, [currentKey]);
  const weightStep = unit === "kg" ? 2.5 : 5;

  return (
    <div className="-mt-2 flex flex-col gap-4 sm:gap-5">
      <div className="sticky top-0 z-10 -mx-4 bg-bg px-4 pb-3 pt-[calc(0.5rem+env(safe-area-inset-top))] sm:-mx-8 sm:px-8">
        <div className="flex items-center gap-2">
          <Link href="/today" aria-label="Back to today" className="-ml-3 grid size-11 shrink-0 place-items-center text-muted hover:text-ink"><Icon name="back" /></Link>
          <div className="min-w-0 flex-1">
            <h1 className="truncate !text-2xl sm:!text-4xl">{name}</h1>
            <p className="text-sm text-muted">{elapsed} min, <span role="status">{status === "saved" ? "all sets saved" : status === "saving" ? "saving…" : "not saved"}</span></p>
          </div>
          <button className={open || !doneCount ? "btn-quiet shrink-0" : "btn-primary shrink-0"} onClick={() => finish()} disabled={finishing}>{finishing ? "Finishing…" : "Finish"}</button>
        </div>
        <div className="mt-2 flex gap-1" role="img" aria-label={`${doneCount} of ${all.length} sets done`}>
          {entries.map((e) => (
            <span key={e.key} className="flex gap-0.5" style={{ flex: e.rows.length }}>
              {e.rows.map((r) => <span key={r.key} className={`h-1.5 flex-1 rounded-full transition-colors ${r.done ? "bg-done" : "bg-raised"}`} />)}
            </span>
          ))}
        </div>
      </div>

      {error && (
        <div role="alert" className="panel flex items-center justify-between gap-4 border border-danger p-4">
          <p>{error}</p>
          {status === "failed" && <button className="btn-quiet" onClick={save}>Save again</button>}
        </div>
      )}
      {entries.length === 0 && <p className="panel p-6 text-muted">Add your first exercise to begin.</p>}

      {entries.map((entry) => {
        const isCurrent = current?.entry.key === entry.key;
        const next = suggestWeight(entry.last, entry.target, unit);
        const nextText = next ? weightText(next) : "";
        const untouched = entry.rows.every((r) => !r.done);
        return (
          <section key={entry.key} className={`panel p-4 transition-colors sm:p-5 ${isCurrent ? "" : "!bg-sunken"}`} aria-label={entry.exercise.name}>
            <div className="flex items-start justify-between gap-3">
              <h2><Link href={`/exercises/${entry.exercise.slug}`} className="hover:underline">{entry.exercise.name}</Link></h2>
              <span className="mt-1 shrink-0 text-sm tabular-nums text-muted">{entry.rows.filter((r) => r.done).length} of {entry.rows.length}</span>
            </div>
            {entry.last.length > 0 && (
              <p className="mt-1 text-sm tabular-nums text-muted">
                Last time: {entry.last.map((s) => (s.weight ? `${fromKg(s.weight, unit)} × ${s.reps}` : s.reps)).join(", ")}
              </p>
            )}
            {isCurrent && next && untouched && entry.rows.some((r) => number(r.weight) < number(nextText)) && (
              <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-done-bg py-2 pl-4 pr-2">
                <p className="text-sm">You got every rep last time. Ready for {nextText} {unit}?</p>
                <button className="min-h-11 shrink-0 rounded-lg bg-done px-4 font-semibold text-on-done active:scale-95"
                  onClick={() => patchRows(entry.key, (rows) => rows.map((r) => ({ ...r, weight: nextText })))}>Use it</button>
              </div>
            )}
            <ol className="mt-3 flex flex-col gap-1.5">
              {entry.rows.map((r, i) => {
                const load = number(r.weight);
                if (current?.row.key !== r.key) return (
                  <li key={r.key}>
                    <button onClick={() => setPicked(r.key)} aria-label={`Set ${i + 1}: ${label(r)}${r.done ? ", done" : ""}. Edit`}
                      className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left tabular-nums transition active:scale-[0.99] ${r.done ? "bg-done-bg" : "bg-raised/50 hover:bg-raised"}`}>
                      <span className={`grid size-7 place-items-center rounded-full text-sm font-semibold ${r.done ? "bg-done text-on-done" : "bg-raised text-muted"}`}>
                        {r.done ? <Icon name="check" className="pop size-4" weight={3.4} /> : i + 1}
                      </span>
                      <span className={r.done ? "font-medium" : "text-muted"}>{label(r)}</span>
                    </button>
                  </li>
                );
                return (
                  <li key={r.key} id="current-set" className="my-1 flex scroll-mt-32 flex-col gap-4 rounded-2xl bg-raised p-4">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold">Set {i + 1}{r.done && <span className="text-done"> done</span>}</p>
                      <button className="-my-2 -mr-2 min-h-11 px-2 text-sm text-muted hover:text-ink" onClick={() => { setPicked(null); patchRows(entry.key, (rows) => rows.filter((x) => x.key !== r.key)); }}>
                        {entry.rows.length > 1 ? "Remove set" : "Remove exercise"}
                      </button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Stepper name={`Set ${i + 1} weight in ${unit}`} caption={unit} value={r.weight} decimal
                        onStep={(d) => step(entry, r, "weight", d * weightStep)} onType={(v) => patchRow(entry.key, r.key, { weight: v })} />
                      <Stepper name={`Set ${i + 1} reps`} caption="reps" value={r.reps}
                        onStep={(d) => step(entry, r, "reps", d)} onType={(v) => patchRow(entry.key, r.key, { reps: v })} />
                    </div>
                    {usesBarbell(entry.exercise) && load >= BAR[unit] && (
                      <div className="flex items-center gap-4"><Barbell total={load} unit={unit} side className="h-16 w-auto" /><p>{describePlates(load, unit)}</p></div>
                    )}
                    {r.done ? (
                      <div className="flex gap-2">
                        <button className="btn-light flex-1" onClick={() => setPicked(null)}>Save changes</button>
                        <button className="btn-text" onClick={() => patchRow(entry.key, r.key, { done: false }, 0)}>Mark as not done</button>
                      </div>
                    ) : (
                      <button className="inline-flex min-h-14 items-center justify-center gap-2 rounded-xl bg-done text-lg font-semibold text-on-done transition active:scale-[0.98]" onClick={() => complete(entry, r)}>
                        <Icon name="check" weight={3} />Complete set {i + 1}
                      </button>
                    )}
                  </li>
                );
              })}
            </ol>
            <button className="btn-text mt-1 !min-h-11 !px-1" onClick={() => patchRows(entry.key, (rows) => [...rows, { ...rows[rows.length - 1], key: crypto.randomUUID(), done: false }])}>
              <Icon name="plus" className="size-5" />Add set
            </button>
          </section>
        );
      })}
      <ExercisePicker onPick={add} />
      {all.length > 0 && !open && <button className="btn-primary !min-h-14 text-lg" onClick={() => finish()} disabled={finishing}>Finish workout</button>}

      <ConfirmSheet ref={finishSheet} title="Finish now?" text={`${open} ${open === 1 ? "set isn't" : "sets aren't"} done and won't be kept.`}
        button={<button className="btn-primary w-full" onClick={() => finish(true)}>Finish workout</button>} />

      <div className="pointer-events-none fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md flex-col gap-2 [&>*]:pointer-events-auto">
        {record && (
          <div role="status" className="pop flex items-center gap-3 rounded-2xl bg-gold px-4 py-2.5 text-bg shadow-2xl">
            <Icon name="trophy" /><p className="flex-1 leading-snug"><strong className="block font-semibold">New personal best</strong>{record}</p>
            <button aria-label="Dismiss" className="-mr-2 grid size-11 place-items-center" onClick={() => setRecord(null)}><Icon name="close" className="size-5" /></button>
          </div>
        )}
        {rest && left > 0 && (
          <div className="pop flex items-center gap-4 rounded-3xl bg-ink p-3 text-bg shadow-2xl">
            <Ring value={left / rest.total} size={68} stroke={6}><span role="timer" aria-label={`Rest, ${clock(left)} left`} className="figure text-xl">{clock(left)}</span></Ring>
            <div className="min-w-0 flex-1">
              <p className="text-sm">{current ? "Rest, then" : "Last set done"}</p>
              {current && <p className="truncate font-semibold">{current.entry.exercise.name}</p>}
              {current && <p className="text-sm tabular-nums">{label(current.row)}</p>}
            </div>
            <button className="min-h-11 rounded-lg px-2 font-semibold hover:bg-black/10" onClick={() => setRest({ end: rest.end + 15000, total: rest.total + 15 })}>+15 s</button>
            <button className="min-h-11 rounded-lg px-2 font-semibold hover:bg-black/10" onClick={() => setRest(null)}>Skip</button>
          </div>
        )}
      </div>
    </div>
  );
}

function Stepper({ name, caption, value, decimal, onStep, onType }: {
  name: string; caption: string; value: string; decimal?: boolean; onStep: (direction: 1 | -1) => void; onType: (value: string) => void;
}) {
  const button = "grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-surface transition hover:brightness-125 active:scale-95";
  return (
    <div className="flex items-center gap-2 rounded-2xl bg-sunken p-1.5">
      <button className={button} aria-label={`Less: ${name}`} onClick={() => onStep(-1)}><Icon name="minus" weight={2.6} /></button>
      <label className="flex min-w-0 flex-1 flex-col items-center">
        <input className="figure w-full bg-transparent text-center text-4xl placeholder:text-muted focus:outline-none" inputMode={decimal ? "decimal" : "numeric"} value={value} placeholder="0"
          maxLength={decimal ? 7 : 3} aria-label={name} onFocus={(e) => e.target.select()} onChange={(e) => onType(e.target.value.replace(decimal ? /[^\d.,]/g : /\D/g, ""))} />
        <span className="text-sm text-muted">{caption}</span>
      </label>
      <button className={button} aria-label={`More: ${name}`} onClick={() => onStep(1)}><Icon name="plus" weight={2.6} /></button>
    </div>
  );
}
