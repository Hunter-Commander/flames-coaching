"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { deleteWorkout, finishWorkout, lastSetsFor, saveNote, saveSets, setExerciseUnit, type SetInput } from "@/lib/actions";
import type { ExerciseSummary } from "@/lib/exercises";
import { dropDraft, readDraft, writeDraft } from "@/lib/draft";
import { cue } from "@/lib/feedback";
import { groupName, groupsOf, inOrder, moveGroup, moveOne, release, roundsOf, ungroup, without } from "@/lib/groups";
import { getRest, nameNext, setRest, watchRest } from "@/lib/rest";
import { plural } from "@/lib/schedule";
import { isRecord, suggestWeight, type Best } from "@/lib/stats";
import type { SetKind } from "@/lib/schema";
import { BAR, estimateMax, formatVolume, fromKg, toKg, type Unit, type Units } from "@/lib/units";
import { Barbell, describePlates } from "./barbell";
import { ExercisePicker } from "./exercise-picker";
import { FeedbackSwitches } from "./feedback";
import { Icon } from "./icon";
import { NumberPad, PadSpace, usePad } from "./number-pad";
import { kinds, SetKinds } from "./set-tag";
import { Sheet } from "./sheet";
import { ConfirmSheet, Submit } from "./submit";
import { Thumb } from "./thumb";
import { otherUnit, UnitToggle } from "./unit-toggle";

type StoredSet = { weight: number; reps: number; restSeconds: number; done: boolean; kind: SetKind };
type LastSet = { weight: number; reps: number };
// Weight and reps are kept as typed text, so half-finished input like "62." isn't mangled.
// `kg` is the exact weight behind that text, so switching units back and forth never shifts it.
type Row = { key: string; weight: string; kg: number; reps: string; restSeconds: number; done: boolean; kind: SetKind };
type Entry = { key: string; exercise: ExerciseSummary; last: LastSet[]; best?: Best; target?: number; note: string; rows: Row[]; /** Back to back with the exercise before it. */ linked?: boolean };
type Props = { id: string; name: string; startedAt: number; unit: Unit; units: Units; initial: { exercise: ExerciseSummary; last: LastSet[]; best?: Best; target?: number; note: string; sets: StoredSet[]; linked?: boolean }[] };

const number = (text: string) => {
  const n = Number(text.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const ago = (ms: number) => (ms < 60000 ? `${Math.max(1, Math.round(ms / 1000))} s ago` : `${Math.floor(ms / 60000)} min ago`);
/** The rest after one round of a superset, wherever in it the plan put it. */
const restAfter = (group: Entry[], round: number) => Math.max(0, ...group.flatMap((e) => (roundsOf(e.rows)[round] ?? []).map((r) => r.restSeconds)));
const restOf = (group: Entry[]) => Math.max(...group.flatMap((e) => e.rows.map((r) => r.restSeconds)));
/** An exercise that leaves a superset takes the rest along, as it had none of its own. */
const settle = (before: Entry[], after: Entry[]) => ungroup(groupsOf(after).map((g) => {
  const was = g.length === 1 && g[0].rows.every((r) => !r.restSeconds) && groupsOf(before).find((x) => x.length > 1 && x.some((e) => e.key === g[0].key));
  return was ? [{ ...g[0], rows: g[0].rows.map((r) => ({ ...r, restSeconds: restOf(was) })) }] : g;
}));
const usesBarbell = (e: ExerciseSummary) => e.equipment.includes("Barbell") && !/\bez\b|landmine/i.test(e.name);

export function WorkoutLogger({ id, name, startedAt, unit: mainUnit, units: initialUnits, initial }: Props) {
  const router = useRouter();
  const [units, setUnits] = useState(initialUnits);
  const unitOf = (e: { exercise: ExerciseSummary }) => units[e.exercise.slug] ?? mainUnit;
  const weightIn = (kg: number, unit: Unit) => ({ kg, weight: kg ? String(fromKg(kg, unit)) : "" });
  const typed = (weight: string, unit: Unit) => ({ weight, kg: toKg(number(weight), unit) });
  const [entries, setEntries] = useState<Entry[]>(() => initial.map((g, i) => ({
    key: String(i), exercise: g.exercise, last: g.last, best: g.best, target: g.target, note: g.note, linked: g.linked,
    rows: g.sets.map((s, j) => ({
      key: `${i}-${j}`, ...weightIn(s.weight, unitOf(g)), reps: s.reps ? String(s.reps) : "", restSeconds: s.restSeconds, done: s.done, kind: s.kind,
    })),
  })));
  const [status, setStatus] = useState<"saved" | "saving" | "failed">("saved");
  const [error, setError] = useState("");
  const [finishing, setFinishing] = useState(false);
  const running = useSyncExternalStore(watchRest, getRest, () => null), rest = running?.workout === id ? running : null;
  const [now, setNow] = useState<number | null>(null);

  // Open sheet: one exercise's menu, its rest time, or one set's type.
  const [menu, setMenu] = useState<{ type: "exercise" | "rest" | "set" | "group"; entry: string; row?: string } | null>(null);
  const [noting, setNoting] = useState<string | null>(null);
  const [record, setRecord] = useState<string | null>(null);
  const { pad, bind, close: closePad } = usePad();
  const finishSheet = useRef<HTMLDialogElement>(null);

  const latest = useRef(entries);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const version = useRef(0);
  const closed = useRef(false);
  const draft = `workout-${id}`;

  const payload = useCallback((): SetInput[] => latest.current.flatMap((e, exercisePosition) => e.rows.map((r, position) => ({
    slug: e.exercise.slug, exercisePosition, position, weight: r.kg,
    reps: Math.round(number(r.reps)), restSeconds: r.restSeconds, done: r.done, kind: r.kind, linked: !!e.linked,
  }))), []);

  const save = useCallback(async () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    if (closed.current) return;
    const mine = version.current;
    setStatus("saving");
    const result = await saveSets(id, payload()).catch(() => ({ ok: false as const, error: "No signal. Your sets are safe on this device and send themselves later." }));
    if (mine !== version.current) return; // Newer changes are already on their way.
    if (result.ok) dropDraft(draft);
    setStatus(result.ok ? "saved" : "failed");
    setError(result.ok ? "" : result.error);
  }, [id, payload, draft]);

  const change = (update: (all: Entry[]) => Entry[], delay = 600) => {
    latest.current = update(latest.current);
    setEntries(latest.current);
    writeDraft(draft, latest.current);
    version.current++;
    setStatus("saving");
    clearTimeout(timer.current);
    timer.current = setTimeout(save, delay);
  };
  const patchRows = (key: string, update: (rows: Row[]) => Row[], delay?: number) =>
    change((all) => { const next = all.map((e) => (e.key === key ? { ...e, rows: update(e.rows) } : e)); return next.every((e) => e.rows.length) ? next : settle(all, without(next, (e) => !e.rows.length)); }, delay);
  const patchRow = (key: string, row: string, patch: Partial<Row>, delay?: number) =>
    patchRows(key, (rows) => rows.map((r) => (r.key === row ? { ...r, ...patch } : r)), delay);

  // The app was closed before the last changes reached the server: bring them back and send them.
  useEffect(() => {
    const kept = readDraft<Entry[]>(draft, 12);
    if (!kept) return;
    change(() => kept.map((e) => ({ ...e, rows: e.rows.map((r) => ({ ...r, ...weightIn(r.kg, unitOf(e)) })) })), 0);
    // Only once, when the workout opens.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Save straight away when the app goes to the background, and again when back online.
  useEffect(() => {
    const flush = () => { if (timer.current) save(); };
    const onHide = () => { if (document.visibilityState === "hidden") flush(); else setNow(Date.now()); };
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
    const again = status === "failed" ? setInterval(save, 15000) : undefined;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => { clearInterval(again); window.removeEventListener("beforeunload", warn); };
  }, [status, save]);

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
  // Beeps and digits change together, so the clock is moved on each beat.
  useEffect(() => watchRest(() => setNow(Date.now())), []);

  function complete(entry: Entry, row: Row) {
    const reps = Math.round(number(row.reps));
    if (!reps) return setError(`Enter the reps for ${entry.exercise.name} before ticking the set.`);
    setError("");
    patchRow(entry.key, row.key, { done: true }, 0);
    const set = { weight: row.kg, reps };
    const earlier = entry.rows.filter((r) => r.done && r.kind !== "warmup" && r.key !== row.key).map((r) => ({ weight: r.kg, reps: number(r.reps) }));
    const beatsToday = earlier.every((e) => isRecord(set, { max: estimateMax(e.weight, e.reps), reps: e.reps }));
    if (row.kind !== "warmup" && isRecord(set, entry.best) && beatsToday) { setRecord(`${entry.exercise.name}: ${label(entry, row)}`); cue("record"); } else { setRecord(null); cue("done"); }
    const group = blocks.find((g) => g.some((e) => e.key === entry.key)) ?? [entry], round = roundsOf(entry.rows).findIndex((x) => x.some((r) => r.key === row.key));
    // In a superset the next exercise follows straight away. The rest comes once the round is done.
    const later = group.slice(group.findIndex((e) => e.key === entry.key) + 1).some((e) => roundsOf(e.rows)[round]?.some((r) => !r.done));
    const pause = later ? 0 : group.length > 1 ? restAfter(group, round) : row.restSeconds;
    // A drop set follows straight away, so there is no rest before it.
    const after = entry.rows[entry.rows.findIndex((r) => r.key === row.key) + 1];
    if (!pause || (after?.kind === "drop" && !after.done)) return setRest(null);
    const at = Date.now();
    setNow(at);
    setRest({ workout: id, end: at + pause * 1000, total: pause, next: "" });
  }

  const label = (entry: Entry, row: Row) => (number(row.weight) ? `${number(row.weight)} ${unitOf(entry)} × ${number(row.reps)}` : `${number(row.reps)} reps`);

  async function add(exercise: ExerciseSummary) {
    const last = await lastSetsFor(exercise.slug).catch(() => []);
    const from = last.length ? last : [{ weight: 0, reps: 10 }, { weight: 0, reps: 10 }, { weight: 0, reps: 10 }];
    change((all) => [...all, {
      key: crypto.randomUUID(), exercise, last, note: "",
      rows: from.map((s) => ({ key: crypto.randomUUID(), ...weightIn(s.weight, unitOf({ exercise })), reps: String(s.reps), restSeconds: 90, done: false, kind: "work" as const })),
    }], 0);
  }
  /** Replaces an exercise but keeps its sets, reps and rest. Weights come from the last time you did the new one. */
  async function swap(key: string, exercise: ExerciseSummary) {
    setMenu(null);
    const last = await lastSetsFor(exercise.slug).catch(() => []);
    change((all) => all.map((e) => (e.key !== key ? e : {
      key: e.key, linked: e.linked, exercise, last, target: e.target, note: "",
      rows: e.rows.map((r, i) => ({ ...r, done: false, ...weightIn((last[i] ?? last.at(-1))?.weight ?? 0, unitOf({ exercise })) })),
    })), 0);
  }
  const move = (key: string, by: 1 | -1) => {
    change((all) => moveOne(all, all.find((e) => e.key === key)!, by) ?? all, 0);
    setMenu(null);
  };
  const shift = (key: string, by: 1 | -1) => {
    change((all) => moveGroup(all, all.find((e) => e.key === key)!, by) ?? all, 0);
    setMenu(null);
  };
  /** Same weights, shown in the other unit. */
  function switchUnit({ exercise: { slug } }: Entry, unit: Unit) {
    setUnits((all) => ({ ...all, [slug]: unit }));
    latest.current = latest.current.map((e) => (e.exercise.slug === slug ? { ...e, rows: e.rows.map((r) => ({ ...r, ...weightIn(r.kg, unit) })) } : e));
    setEntries(latest.current);
    setExerciseUnit(slug, unit).catch(() => setError("The unit wasn't saved for next time. Your weights are fine."));
  }
  async function writeNote(entry: Entry, note: string) {
    const kept = note.trim();
    setNoting(null);
    if (kept === entry.note) return;
    const result = await saveNote(entry.exercise.slug, kept).catch(() => null);
    if (!result?.ok) return setError("The note wasn't saved. Check your connection and edit it again.");
    latest.current = latest.current.map((e) => (e.exercise.slug === entry.exercise.slug ? { ...e, note: kept } : e));
    setEntries(latest.current);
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
      cue("finish");
      dropDraft(draft);
      setRest(null);
      closed.current = true;
      setStatus("saved");
      router.refresh();
      window.scrollTo(0, 0);
    } else { setError(result.error); setFinishing(false); if (status === "saving") save(); }
  }

  const elapsed = now ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0;
  const time = elapsed >= 3600 ? `${Math.floor(elapsed / 3600)}:${String(Math.floor((elapsed % 3600) / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}` : clock(elapsed);
  const all = entries.flatMap((entry) => entry.rows.map((row) => ({ entry, row })));
  const doneCount = all.filter((x) => x.row.done).length, open = all.length - doneCount;
  const volume = all.reduce((n, { row: r }) => n + (r.done && r.kind !== "warmup" ? r.kg * number(r.reps) : 0), 0);
  const blocks = groupsOf(entries), order = blocks.flatMap((group) => inOrder(group).map((x) => ({ ...x, group })));
  const current = order.find((x) => !x.row.done && x.group.some((e) => e.rows.some((r) => r.done))) ?? order.find((x) => !x.row.done);
  const currentGroup = current?.group[0].key, currentRow = current && current.group.length > 1 ? current.row.key : undefined;
  const upNextOf = (x: { entry: Entry; row: Row }) => `${x.entry.exercise.name}, ${label(x.entry, x.row)}`;
  // The alert names the next set as it stands now, even if you changed it during the rest.
  const nextLine = !current ? "Last set done" : `Next: ${current.group.length > 1 ? upNextOf(current) : label(current.entry, current.row)}`;
  const upNext = current ? upNextOf(current) : "";
  useEffect(() => { if (rest) nameNext(upNext); }, [rest, upNext]);
  const shownEntry = useRef(currentGroup);
  // When an exercise is finished, bring the next one into view.
  useEffect(() => {
    if (currentGroup === shownEntry.current) return;
    shownEntry.current = currentGroup;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (doneCount && currentGroup) document.getElementById(`entry-${currentGroup}`)?.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
  }, [currentGroup, doneCount]);
  // Inside a superset, only move the screen when the next set is out of sight.
  const shownRow = useRef(currentRow);
  useEffect(() => {
    if (currentRow === shownRow.current) return;
    shownRow.current = currentRow;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (doneCount && currentRow) document.getElementById(`set-${currentRow}`)?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
  }, [currentRow, doneCount]);
  const menuEntry = menu && entries.find((e) => e.key === menu.entry);
  const menuRow = menuEntry?.rows.find((r) => r.key === menu?.row);
  const typing = pad ? all.map((x) => ({ ...x, n: x.entry.rows.indexOf(x.row) + 1 })).find((x) => pad.startsWith(`${x.row.key}:`)) : undefined;
  const field = pad?.endsWith(":weight") ? "weight" : "reps";
  const menuGroup = blocks.find((g) => menuEntry && g.includes(menuEntry)) ?? [];
  // On the smallest phones, last time's set takes two lines instead of being cut off.
  const before = "truncate text-center tabular-nums text-muted max-[359px]:whitespace-normal max-[359px]:text-sm max-[359px]:leading-tight";
  const cell = "h-10 w-full min-w-0 rounded-lg text-center font-semibold tabular-nums placeholder:font-normal placeholder:text-muted";
  const cols = "grid grid-cols-[2.25rem_minmax(0,1fr)_4.25rem_3.25rem_2.75rem] items-center gap-1.5 px-3 min-[24rem]:px-5 min-[25rem]:px-6 sm:grid-cols-[3rem_minmax(0,1fr)_7rem_6rem_3.5rem] sm:gap-3 sm:px-6";

  return (
    <div className="-mt-2 flex flex-col gap-3 sm:gap-4">
      <div className="sticky top-[calc(0.5rem+env(safe-area-inset-top))] z-10 float edge-top rounded-(--corner) px-4 pt-3 min-[24rem]:px-5 min-[25rem]:px-6">
        <div className="flex items-center gap-1">
          <Link href="/today" aria-label="Back to workouts" className="-ml-3 grid size-11 shrink-0 place-items-center text-muted hover:text-ink"><Icon name="back" /></Link>
          <h1 className="min-w-0 flex-1 truncate !text-lg sm:!text-2xl">{name}</h1>
          <button className={`${open || !doneCount ? "btn-quiet" : "btn-primary"} !min-h-11 shrink-0 !px-4`} onClick={() => finish()} disabled={finishing}>{finishing ? "Finishing…" : "Finish"}</button>
        </div>
        <dl className="mt-1 flex items-end gap-6 pb-2 tabular-nums">
          {[["Time", time], ["Volume", formatVolume(volume, mainUnit)], ["Sets", `${doneCount}/${all.length}`]].map(([k, v]) => <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="figure mt-0.5 text-2xl">{v}</dd></div>)}
          <p role="status" className={`ml-auto text-sm ${status === "failed" ? "text-danger" : "text-muted"}`}>{status === "saved" ? "Saved" : status === "saving" ? "Saving…" : "Not sent yet"}</p>
        </dl>
        <div className="mb-3 h-1 rounded-full bg-white/15" role="img" aria-label={`${doneCount} of ${all.length} sets done`}><div className="h-1 rounded-full bg-ink transition-[width] duration-300" style={{ width: `${all.length ? (doneCount / all.length) * 100 : 0}%` }} /></div>
      </div>

      {error && (
        <div role="alert" className="panel flex items-center justify-between gap-4 border border-danger p-edge">
          <p>{error}</p>
          {status === "failed" && <button className="btn-quiet shrink-0 whitespace-nowrap" onClick={save}>Try now</button>}
        </div>
      )}
      {entries.length === 0 && <p className="panel p-6 text-muted">Add your first exercise to begin.</p>}

      {blocks.map((group) => {
        const grouped = group.length > 1, rounds = Math.max(...group.map((e) => roundsOf(e.rows).length)), pause = restOf(group);
        const cards = group.map((entry) => {
        const unit = unitOf(entry);
        const next = suggestWeight(entry.last, entry.target, unit);
        const nextText = next ? weightIn(next, unit).weight : "";
        const untouched = entry.rows.every((r) => !r.done);
        const open = entry.rows.find((r) => !r.done), load = open ? number(open.weight) : 0;
        const restFor = entry.rows.find((r) => r.kind !== "warmup")?.restSeconds ?? entry.rows[0].restSeconds;
        let work = 0;
        return (
          <section key={entry.key} id={grouped ? undefined : `entry-${entry.key}`} className={`py-3 sm:py-4 ${grouped ? "" : "panel scroll-mt-36 overflow-hidden"}`} aria-label={entry.exercise.name}>
            <div className="flex items-center gap-3 pl-3 pr-1 min-[24rem]:pl-5 min-[24rem]:pr-2 min-[25rem]:pl-6 min-[25rem]:pr-3 sm:pl-6 sm:pr-3">
              <Link href={`/exercises/${entry.exercise.slug}`} className="flex min-w-0 flex-1 items-center gap-3 hover:underline"><Thumb exercise={entry.exercise} /><h2>{entry.exercise.name}</h2></Link>
              <button className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-raised hover:text-ink" aria-label={`Options for ${entry.exercise.name}`} onClick={() => setMenu({ type: "exercise", entry: entry.key })}><Icon name="more" weight={2.6} /></button>
            </div>
            <div className="px-3 min-[24rem]:px-5 min-[25rem]:px-6 sm:px-6">
              {noting === entry.key
                ? <textarea className="field mt-2" rows={2} maxLength={500} autoFocus defaultValue={entry.note} aria-label={`Note for ${entry.exercise.name}`} placeholder="Seat height, grip, how it felt" onBlur={(e) => writeNote(entry, e.target.value)} />
                : entry.note && <button className="mt-2 block w-full whitespace-pre-line text-left text-muted" aria-label={`Edit note: ${entry.note}`} onClick={() => setNoting(entry.key)}>{entry.note}</button>}
              {!grouped && <button className="flex min-h-11 items-center gap-2 text-sm font-medium text-muted hover:text-ink" onClick={() => setMenu({ type: "rest", entry: entry.key })}><Icon name="clock" className="size-5" />{entry.rows.some((r) => r.kind !== "warmup" && r.restSeconds !== restFor) ? "Rest differs by set" : restFor ? `Rest ${clock(restFor)}` : "No rest timer"}</button>}
            </div>
            {next && untouched && entry.rows.some((r) => r.kind !== "warmup" && number(r.weight) < number(nextText)) && (
              <div className="mx-3 mb-2 min-[24rem]:mx-5 min-[25rem]:mx-6 flex items-center justify-between gap-3 rounded-xl bg-raised py-1.5 pl-4 pr-1.5 sm:mx-6">
                <p className="text-sm">You got every rep last time. Ready for {nextText} {unit}?</p>
                <button className="btn-text !min-h-11 shrink-0 !text-link" onClick={() => patchRows(entry.key, (rows) => rows.map((r) => (r.kind === "warmup" ? r : { ...r, ...weightIn(next, unit) })))}>Use it</button>
              </div>
            )}
            <div className={`${cols} pb-1 text-center text-sm text-muted`}><span aria-hidden>Set</span><span aria-hidden><span className="max-[359px]:hidden">Previous</span><span className="min-[360px]:hidden">Last</span></span><UnitToggle unit={unit} exercise={entry.exercise.name} onClick={() => switchUnit(entry, otherUnit(unit))} /><span aria-hidden>Reps</span><span /></div>
            <ol>
              {entry.rows.map((r, i) => {
                const n = r.kind === "warmup" ? 0 : ++work;
                const last = r.kind === "warmup" ? undefined : entry.last[n - 1];
                const lastText = last ? (last.weight ? `${fromKg(last.weight, unit)} × ${last.reps}` : `${last.reps} reps`) : "";
                const box = r.done ? "bg-transparent" : "bg-raised";
                return (
                  <li key={r.key} id={`set-${r.key}`} aria-current={r.key === currentRow ? "step" : undefined} className={`${cols} min-h-13 scroll-mb-36 scroll-mt-36 transition-colors ${r.done ? "bg-done-bg" : r.key === currentRow ? "shadow-[inset_3px_0_0_var(--ink)]" : ""}`}>
                    <button className={`grid h-10 place-items-center rounded-lg font-semibold hover:brightness-125 ${box} ${kinds[r.kind].className}`} aria-label={`Set ${i + 1}, ${kinds[r.kind].name}. Change type`}
                      onClick={() => setMenu({ type: "set", entry: entry.key, row: r.key })}>{kinds[r.kind].letter || n}</button>
                    {last && !r.done
                      ? <button className={`${before} h-11 rounded-lg hover:text-ink`} aria-label={`Use last time for set ${i + 1}: ${lastText}`} onClick={() => patchRow(entry.key, r.key, { ...weightIn(last.weight, unit), reps: String(last.reps) })}>{lastText}</button>
                      : <span className={before}>{lastText || "-"}</span>}
                    <input className={`${cell} ${box}`} {...bind(`${r.key}:weight`)} maxLength={7} placeholder="0" value={r.weight} aria-label={`Set ${i + 1} weight in ${unit}`} onChange={(e) => patchRow(entry.key, r.key, typed(e.target.value.replace(/[^\d.,]/g, ""), unit))} />
                    <input className={`${cell} ${box}`} {...bind(`${r.key}:reps`)} maxLength={3} placeholder="0" value={r.reps} aria-label={`Set ${i + 1} reps`} onChange={(e) => patchRow(entry.key, r.key, { reps: e.target.value.replace(/\D/g, "") })} />
                    <button className="grid h-13 place-items-center" aria-pressed={r.done} aria-label={`Set ${i + 1} done`} onClick={() => (r.done ? (patchRow(entry.key, r.key, { done: false }, 0), setRest(null)) : complete(entry, r))}>
                      <span className={`grid size-8 place-items-center rounded-lg transition active:scale-90 ${r.done ? "pop bg-done text-on-done" : "bg-raised text-muted hover:text-ink"}`}><Icon name="check" className="size-5" weight={3} /></span>
                    </button>
                  </li>
                );
              })}
            </ol>
            {current?.entry.key === entry.key && usesBarbell(entry.exercise) && load >= BAR[unit] && (
              <div className="mx-3 mt-2 min-[24rem]:mx-5 min-[25rem]:mx-6 flex items-center gap-4 text-sm text-muted sm:mx-6"><Barbell total={load} unit={unit} side className="h-14 w-auto shrink-0" /><p>{describePlates(load, unit)}</p></div>
            )}
            <div className="mt-2 px-3 min-[24rem]:px-5 min-[25rem]:px-6 sm:px-6">
              <button className="btn-quiet !min-h-11 w-full" onClick={() => patchRows(entry.key, (rows) => [...rows, { ...rows[rows.length - 1], kind: "work", key: crypto.randomUUID(), done: false }])}><Icon name="plus" className="size-5" />Add set</button>
            </div>
          </section>
        );
        });
        return !grouped ? cards : (
          <section key={group[0].key} id={`entry-${group[0].key}`} aria-label={groupName(group.length)} className="panel scroll-mt-36 overflow-hidden">
            <div className="flex items-center gap-3 bg-raised py-1.5 pl-3 pr-1 sm:pl-6 sm:pr-3">
              <Icon name="link" className="size-5 shrink-0" />
              <div className="min-w-0 flex-1"><h2 className="leading-snug">{groupName(group.length)}</h2><p className="text-sm text-muted">{plural(rounds, "round")}, back to back</p></div>
              <button className="flex min-h-11 shrink-0 items-center gap-2 px-2 text-sm font-medium text-muted hover:text-ink" aria-label={`Rest after each round: ${pause ? clock(pause) : "off"}`} onClick={() => setMenu({ type: "rest", entry: group[0].key })}><Icon name="clock" className="size-5" />{pause ? clock(pause) : "Off"}</button>
              <button className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:text-ink" aria-label={`Options for ${groupName(group.length).toLowerCase()}`} onClick={() => setMenu({ type: "group", entry: group[0].key })}><Icon name="more" weight={2.6} /></button>
            </div>
            <div className="divide-y divide-line">{cards}</div>
          </section>
        );
      })}
      <ExercisePicker onPick={add} label={<><Icon name="plus" className="size-5" />Add exercise</>} className="btn-quiet w-full" />
      {all.length > 0 && !open && <button className="btn-primary !min-h-14 text-lg" onClick={() => finish()} disabled={finishing}>Finish workout</button>}
      <form action={deleteWorkout.bind(null, id)} onSubmit={() => { closed.current = true; dropDraft(draft); setRest(null); clearTimeout(timer.current); timer.current = undefined; setStatus("saved"); }} className="pb-24 text-center">
        <Submit className="btn-text !text-danger" confirm={{ title: "Discard this workout?", text: "Everything you logged in it is deleted.", action: "Discard workout" }}>Discard workout</Submit>
      </form>

      <ConfirmSheet ref={finishSheet} title="Finish now?" text={`${open} ${open === 1 ? "set isn't" : "sets aren't"} done and won't be kept.`}
        button={<button className="btn-primary w-full" onClick={() => finish(true)}>Finish workout</button>} />

      {menu?.type === "exercise" && menuEntry && (
        <Sheet title={menuEntry.exercise.name} onClose={() => setMenu(null)}>
          <button className="sheet-item" onClick={() => { setNoting(menuEntry.key); setMenu(null); }}><Icon name="note" />{menuEntry.note ? "Edit note" : "Add a note"}</button>
          <Link className="sheet-item" href={`/exercises/${menuEntry.exercise.slug}`}><Icon name="chart" />History and how to do it</Link>
          <ExercisePicker className="sheet-item" start={menuEntry.exercise.muscles[0] ?? ""} label={<><Icon name="swap" />Swap exercise</>} onPick={(e) => swap(menuEntry.key, e)} />
          {moveOne(entries, menuEntry, -1) && <button className="sheet-item" onClick={() => move(menuEntry.key, -1)}><Icon name="back" className="size-6 rotate-90" />Move up</button>}
          {moveOne(entries, menuEntry, 1) && <button className="sheet-item" onClick={() => move(menuEntry.key, 1)}><Icon name="next" className="size-6 rotate-90" />Move down</button>}
          {menuGroup.length > 1 && <button className="sheet-item" onClick={() => { change((all) => settle(all, release(all, all.find((e) => e.key === menuEntry.key)!)), 0); setMenu(null); }}><Icon name="close" />Take out of the {groupName(menuGroup.length).toLowerCase()}</button>}
          <button className="sheet-item text-danger" onClick={() => { change((all) => settle(all, without(all, (e) => e.key === menuEntry.key)), 0); setMenu(null); }}><Icon name="trash" />Remove exercise</button>
        </Sheet>
      )}
      {menu?.type === "group" && menuEntry && (
        <Sheet title={groupName(menuGroup.length)} onClose={() => setMenu(null)}>
          {moveGroup(entries, menuEntry, -1) && <button className="sheet-item" onClick={() => shift(menuEntry.key, -1)}><Icon name="up" />Move up</button>}
          {moveGroup(entries, menuEntry, 1) && <button className="sheet-item" onClick={() => shift(menuEntry.key, 1)}><Icon name="down" />Move down</button>}
          <button className="sheet-item" onClick={() => { const keys = menuGroup.map((e) => e.key); change((all) => settle(all, all.map((e) => (keys.includes(e.key) ? { ...e, linked: false } : e))), 0); setMenu(null); }}><Icon name="close" />Do them one at a time</button>
        </Sheet>
      )}
      {menu?.type === "rest" && menuEntry && (
        <Sheet title={menuGroup.length > 1 ? "Rest after each round" : "Rest between sets"} onClose={() => setMenu(null)}>
          <div className="grid grid-cols-3 gap-3 pt-2">
            {[0, 30, 45, 60, 75, 90, 120, 150, 180, 210, 240, 300].map((s) => (
              <button key={s} className="chip w-full justify-center !bg-raised aria-pressed:!bg-ink" aria-pressed={menuGroup.length > 1 ? restOf(menuGroup) === s : menuEntry.rows.every((r) => r.restSeconds === s)}
                onClick={() => { const keys = menuGroup.map((e) => e.key); change((all) => all.map((e) => (keys.includes(e.key) ? { ...e, rows: e.rows.map((r) => ({ ...r, restSeconds: s })) } : e)), 0); setMenu(null); }}>{s ? clock(s) : "Off"}</button>
            ))}
          </div>
          <div className="mt-5 border-t border-line px-1 pb-2 pt-5"><FeedbackSwitches /></div>
        </Sheet>
      )}
      {menu?.type === "set" && menuEntry && menuRow && (
        <Sheet title="Set type" onClose={() => setMenu(null)}>
          <SetKinds value={menuRow.kind} onPick={(kind) => { patchRow(menuEntry.key, menuRow.key, { kind }, 0); setMenu(null); }} />
          <button className="sheet-item text-danger" onClick={() => { patchRows(menuEntry.key, (rows) => rows.filter((x) => x.key !== menuRow.key), 0); setMenu(null); }}><Icon name="trash" />{menuEntry.rows.length > 1 ? "Remove set" : "Remove exercise"}</button>
        </Sheet>
      )}

      {typing && <PadSpace />}
      <div className="pointer-events-none fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md flex-col gap-2 [&>*]:pointer-events-auto">
        {record && (
          <div role="status" className="pop flex items-center gap-3 rounded-2xl bg-gold px-4 py-2.5 text-bg shadow-2xl">
            <Icon name="trophy" /><p className="flex-1 leading-snug"><strong className="block font-semibold">New personal best</strong>{record}</p>
            <button aria-label="Dismiss" className="-mr-2 grid size-11 place-items-center" onClick={() => setRecord(null)}><Icon name="close" className="size-5" /></button>
          </div>
        )}
        {rest?.over && now && (
          <div role="status" className="pop flex items-center gap-3 lead rounded-2xl p-2 pl-4">
            <p className="min-w-0 flex-1 leading-snug"><strong className="block font-semibold">Rest ended {ago(now - rest.end)}</strong><span className="block truncate text-sm">{nextLine}</span></p>
            <button className="min-h-12 rounded-xl bg-bg px-4 font-semibold text-ink" onClick={() => setRest(null)}>OK</button>
          </div>
        )}
        {rest && !rest.over && left > 0 && (
          <div className="pop relative overflow-hidden lead rounded-2xl">
            <div className="absolute inset-x-0 top-0 h-1 bg-black/15"><div className="h-1 bg-black transition-[width] duration-500 ease-linear" style={{ width: `${Math.min(1, left / rest.total) * 100}%` }} /></div>
            <div className="flex items-center gap-1 p-2 pt-3">
              <button className="min-h-12 rounded-xl px-3 font-semibold hover:bg-black/10" aria-label="15 seconds less" onClick={() => setRest({ ...rest, end: rest.end - 15000 })}>-15</button>
              <p className="min-w-0 flex-1 text-center"><span role="timer" aria-label={`Rest, ${clock(left)} left`} className="figure block text-4xl"><span key={left <= 3 ? left : "run"} className={left <= 3 ? "pop inline-block" : undefined}>{clock(left)}</span></span><span className="block truncate text-sm">{nextLine}</span></p>
              <button className="min-h-12 rounded-xl px-3 font-semibold hover:bg-black/10" aria-label="15 seconds more" onClick={() => setRest({ ...rest, end: rest.end + 15000, total: rest.total + 15 })}>+15</button>
              <button className="min-h-12 rounded-xl bg-bg px-4 font-semibold text-ink" onClick={() => setRest(null)}>Skip</button>
            </div>
          </div>
        )}
        {pad && typing && (
          <NumberPad key={pad} id={pad} label={`${typing.entry.exercise.name}, set ${typing.n} ${field}`} value={typing.row[field]} decimal={field === "weight"} maxLength={field === "weight" ? 7 : 3}
            step={field === "reps" ? 1 : unitOf(typing.entry) === "kg" ? 2.5 : 5} onChange={(text) => patchRow(typing.entry.key, typing.row.key, field === "weight" ? typed(text, unitOf(typing.entry)) : { reps: text })} onClose={closePad}
            enter={field === "weight" ? undefined : { label: typing.row.done ? "Close number pad" : `Tick set ${typing.n}`, run: () => {
              if (!typing.row.done) complete(typing.entry, typing.row);
              if (typing.row.done || number(typing.row.reps)) closePad();
            } }} />
        )}
      </div>
    </div>
  );
}
