"use client";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { savePlan, setExerciseUnit } from "@/lib/actions";
import { dropDraft, readDraft, writeDraft } from "@/lib/draft";
import type { ExerciseSummary } from "@/lib/exercises";
import type { PlanSet } from "@/lib/plan-sets";
import type { Schedule } from "@/lib/schedule";
import type { SetKind } from "@/lib/schema";
import { fromKg, toKg, type Unit, type Units } from "@/lib/units";
import { ExercisePicker } from "./exercise-picker";
import { Icon } from "./icon";
import { readSchedule, ScheduleFields, scheduleText, WEEKS_ERROR } from "./schedule-fields";
import { NumberPad, PadSpace, usePad } from "./number-pad";
import { kinds, SetKinds } from "./set-tag";
import { Sheet } from "./sheet";
import { Thumb } from "./thumb";
import { otherUnit, UnitToggle } from "./unit-toggle";

// Numbers are kept as typed text, so half-finished input isn't mangled. `kg` is the exact weight behind the text.
type Row = { key: string; kind: SetKind; weight: string; kg: number | null; reps: string; rest: string };
const limits = { weight: [0, 1500], reps: [1, 100], rest: [0, 900] } as const;
const number = (text: string) => Number(text.replace(",", "."));
const typed = (weight: string, unit: Unit) => ({ weight, kg: weight === "" ? null : toKg(number(weight), unit) });
type Item = { key: string; exercise: ExerciseSummary; rows: Row[] };
const grid = "grid items-center gap-1.5 sm:gap-3";
const wide = `${grid} grid-cols-[2.25rem_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_2.25rem] sm:grid-cols-[3rem_7rem_7rem_7rem_2.75rem]`;
const slim = `${grid} grid-cols-[2.25rem_minmax(0,1fr)_minmax(0,1fr)_2.25rem] sm:grid-cols-[3rem_7rem_7rem_2.75rem]`;
const cell = "h-11 w-full min-w-0 rounded-lg bg-raised text-center font-semibold tabular-nums placeholder:font-normal placeholder:text-muted";

/** With `forClients`, a coach's routine: sets, reps and rest only. Clients pick their own weights, and the coach plans days when sending it. */
export function PlanEditor({ id, name: initialName, items: initial, unit: mainUnit, units: initialUnits = {}, schedule = null, today, coach, forClients = false, owner }: {
  id: string | null; name: string; items: { exercise: ExerciseSummary; sets: PlanSet[] }[]; unit: Unit; units?: Units; schedule?: Schedule | null; today: string; coach?: string; forClients?: boolean; owner: string;
}) {
  const [name, setName] = useState(initialName);
  const [units, setUnits] = useState(initialUnits);
  const unitOf = (i: { exercise: ExerciseSummary }) => units[i.exercise.slug] ?? mainUnit;
  const [items, setItems] = useState<Item[]>(() => initial.map((item, i) => ({ key: String(i), exercise: item.exercise, rows: item.sets.map((s, j) => ({
    key: `${i}-${j}`, kind: s.kind, kg: s.weight, weight: s.weight === null ? "" : String(fromKg(s.weight, unitOf(item))), reps: String(s.reps), rest: String(s.restSeconds),
  })) })));
  const [when, setWhen] = useState(() => scheduleText(schedule, today));
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  // Open sheet: an exercise's menu, or with `row`, that set's type.
  const [menu, setMenu] = useState<{ item: string; row?: string } | null>(null);

  // Kept on the device until it's saved or cancelled. Dropped if the routine itself has changed in the meantime.
  const draft = `plan-${forClients ? "coach-" : ""}${id ?? `new-${owner}`}`;
  const [first] = useState({ name, items, when, from: JSON.stringify([initialName, initial, schedule]) });
  const [restored, setRestored] = useState(false);
  const ready = useRef(false), sent = useRef(false);
  const fill = (d: Pick<typeof first, "name" | "items" | "when">) => { setName(d.name); setItems(d.items); setWhen(d.when); };
  useEffect(() => {
    const kept = readDraft<typeof first>(draft, 24 * 7);
    if (kept?.from === first.from) {
      fill({ ...kept, items: kept.items.map((i) => ({ ...i, rows: i.rows.map((r) => (r.kg === null ? r : { ...r, weight: String(fromKg(r.kg, unitOf(i))) })) })) });
      setRestored(true);
    }
    // Leaving the page after saving is what tells us the save worked.
    return () => { if (sent.current) dropDraft(draft); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!ready.current) { ready.current = true; return; }
    if (JSON.stringify([name, items, when]) === JSON.stringify([first.name, first.items, first.when])) dropDraft(draft);
    else writeDraft(draft, { name, items, when, from: first.from });
  }, [name, items, when, first, draft]);

  const { pad, bind, close: closePad } = usePad();
  const typing = pad ? items.flatMap((item) => item.rows.map((row, i) => ({ item, row, n: i + 1 }))).find((x) => pad.startsWith(`${x.row.key}:`)) : undefined;
  const field = pad?.split(":")[1] as "weight" | "reps" | "rest";

  const cols = forClients ? slim : wide;
  const alike = (a: Row, b: Row) => a.reps === b.reps && a.rest === b.rest && (forClients || (a.kind === b.kind && a.weight === b.weight));
  const copy = (from: Row, to: Row): Row => (forClients ? { ...to, reps: from.reps, rest: from.rest } : { ...from, key: to.key });

  const patchRows = (key: string, update: (rows: Row[]) => Row[]) => setItems((all) => all.map((i) => (i.key === key ? { ...i, rows: update(i.rows) } : i)));
  const patchRow = (key: string, row: string, change: Partial<Row>) => patchRows(key, (rows) => rows.map((r) => (r.key === row ? { ...r, ...change } : r)));
  /** Same weights, shown in the other unit. */
  const switchUnit = ({ exercise: { slug } }: Item, unit: Unit) => {
    setUnits((all) => ({ ...all, [slug]: unit }));
    setItems((all) => all.map((i) => (i.exercise.slug !== slug ? i : { ...i, rows: i.rows.map((r) => (r.kg === null || Number.isNaN(r.kg) ? r : { ...r, weight: String(fromKg(r.kg, unit)) })) })));
    setExerciseUnit(slug, unit).catch(() => setError("The unit wasn't saved for next time. Your weights are fine."));
  };
  const move = (from: number, by: number) => {
    setItems((all) => {
      const next = [...all];
      next.splice(from + by, 0, ...next.splice(from, 1));
      return next;
    });
    setMenu(null);
  };
  const at = items.findIndex((i) => i.key === menu?.item), picked = items[at], pickedRow = picked?.rows.find((r) => r.key === menu?.row);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!items.length) return setError("Add at least one exercise.");
    for (const item of items) for (const [i, r] of item.rows.entries()) for (const f of ["weight", "reps", "rest"] as const) {
      const [min, max] = f === "weight" && unitOf(item) === "lb" ? [0, 3300] : limits[f], n = number(r[f]);
      if (!(n >= min && n <= max)) return setError(`${item.exercise.name}, set ${i + 1}: ${f} has to be between ${min} and ${max}.`);
    }
    const planned = readSchedule(when);
    if (when.days.length && !planned) return setError(WEEKS_ERROR);
    setError("");
    start(async () => {
      sent.current = true;
      const result = await savePlan(id, {
        name, schedule: planned, items: items.map((i) => ({ slug: i.exercise.slug, sets: i.rows.map((r) => ({
          kind: r.kind, weight: r.kg, reps: +r.reps, restSeconds: +r.rest,
        })) })),
      }).catch((e) => { unstable_rethrow(e); return { ok: false as const, error: "Couldn't save. Check your connection. Your routine is kept on this device." }; });
      if (result && !result.ok) { sent.current = false; setError(result.error); }
    });
  }

  return (
    <>
    <form onSubmit={submit} className="flex flex-col gap-5">
      {restored && (
        <div role="status" className="flex items-center justify-between gap-3 rounded-2xl bg-raised py-1.5 pl-4 pr-1.5">
          <p className="text-sm">Your unsaved changes are back.</p>
          <button type="button" className="btn-text !min-h-11 shrink-0 !px-3" onClick={() => { fill(first); setRestored(false); }}>Start over</button>
        </div>
      )}
      <label className="flex flex-col gap-1.5">Name
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} placeholder="Push day" />
      </label>
      {items.length > 0 && (
        <>
          <p className="text-sm text-muted">{forClients ? "Clients fill in their own weights when they train." : "Leave the weight empty to start from what you lifted last time. Tap a set's number to make it a warm-up, drop set or set to failure."}</p>
          <ol className="flex flex-col gap-3">
            {items.map((item) => {
              const unit = unitOf(item);
              let work = 0;
              return (
                <li key={item.key} aria-label={item.exercise.name} className="panel flex flex-col gap-3 p-edge">
                  <div className="-mr-2 flex items-center gap-3"><Thumb exercise={item.exercise} /><p className="min-w-0 flex-1 font-medium">{item.exercise.name}</p>
                    <button type="button" className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-raised hover:text-ink" aria-label={`Options for ${item.exercise.name}`} onClick={() => setMenu({ item: item.key })}><Icon name="more" weight={2.6} /></button></div>
                  <div className={`${cols} text-center text-sm text-muted`}><span aria-hidden>Set</span>{!forClients && <UnitToggle type="button" unit={unit} exercise={item.exercise.name} onClick={() => switchUnit(item, otherUnit(unit))} />}<span aria-hidden>Reps</span><span aria-hidden className="whitespace-nowrap">Rest (s)</span><span /></div>
                  <ol className="-mt-1 flex flex-col gap-1.5">
                    {item.rows.map((r, i) => {
                      const n = r.kind === "warmup" && !forClients ? 0 : ++work, set = `Set ${i + 1}`;
                      const input = (field: "weight" | "reps" | "rest", label: string, more: React.ComponentProps<"input">) => (
                        <input className={cell} {...bind(`${r.key}:${field}`)} aria-label={`${set} ${label}`} value={r[field]} onChange={(e) => patchRow(item.key, r.key, field === "weight" ? typed(e.target.value.replace(/[^\d.,]/g, ""), unit) : { [field]: e.target.value.replace(/\D/g, "") })} {...more} />
                      );
                      return (
                        <li key={r.key} className={cols}>
                          {forClients ? <span className="text-center font-semibold text-muted">{n}</span> : <button type="button" className={`grid h-11 place-items-center rounded-lg bg-raised font-semibold hover:brightness-125 ${kinds[r.kind].className}`} aria-label={`${set}, ${kinds[r.kind].name}. Change type`} onClick={() => setMenu({ item: item.key, row: r.key })}>{kinds[r.kind].letter || n}</button>}
                          {!forClients && input("weight", `weight in ${unit}`, { maxLength: 7, placeholder: "-" })}
                          {input("reps", "reps", { maxLength: 3, required: true })}
                          {input("rest", "rest in seconds", { maxLength: 3, required: true })}
                          <button type="button" className="grid h-11 place-items-center rounded-lg text-muted hover:text-ink disabled:opacity-30" disabled={item.rows.length === 1} aria-label={`Remove set ${i + 1}`} onClick={() => patchRows(item.key, (rows) => rows.filter((x) => x.key !== r.key))}><Icon name="close" className="size-5" /></button>
                        </li>
                      );
                    })}
                  </ol>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="btn-quiet !min-h-11 flex-1 whitespace-nowrap !px-3 sm:flex-none" disabled={item.rows.length >= 20} onClick={() => patchRows(item.key, (rows) => [...rows, { ...rows[rows.length - 1], key: crypto.randomUUID() }])}><Icon name="plus" className="size-5" />Add set</button>
                    {item.rows.some((r) => !alike(r, item.rows[0])) && <button type="button" className="btn-text !min-h-11 whitespace-nowrap !px-3" onClick={() => patchRows(item.key, (rows) => rows.map((r) => copy(rows[0], r)))}>Make all like set 1</button>}
                  </div>
                </li>
              );
            })}
          </ol>
        </>
      )}
      <ExercisePicker onPick={(exercise) => setItems((all) => [...all, {
        key: crypto.randomUUID(), exercise, rows: [0, 1, 2].map(() => ({ key: crypto.randomUUID(), kind: "work", weight: "", kg: null, reps: "10", rest: "90" })),
      }])} />
      {forClients ? null : coach ? <p className="text-muted">{coach} sent you this and picks its days.</p> : <ScheduleFields value={when} onChange={setWhen} hint="Pick days to put this in your weekly split. Leave them empty to do it any day." />}
      {error && <p role="alert" className="text-danger">{error}</p>}
      <div className="flex gap-2">
        <button className="btn-primary flex-1 sm:flex-none" disabled={busy}>{busy ? "Saving…" : "Save routine"}</button>
        <Link href="/plans" className="btn-text" onClick={() => { sent.current = true; }}>Cancel</Link>
      </div>
    </form>
    {/* Outside the form, so its buttons can't submit it. */}
    {pad && typing && (
      <>
        <PadSpace />
        <div className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-md">
          <NumberPad key={pad} id={pad} label={`${typing.item.exercise.name}, set ${typing.n} ${field}`} value={typing.row[field]} decimal={field === "weight"} maxLength={field === "weight" ? 7 : 3}
            step={field === "reps" ? 1 : field === "rest" ? 15 : unitOf(typing.item) === "kg" ? 2.5 : 5} onChange={(text) => patchRow(typing.item.key, typing.row.key, field === "weight" ? typed(text, unitOf(typing.item)) : { [field]: text })} onClose={closePad} />
        </div>
      </>
    )}
    {picked && !menu?.row && (
      <Sheet title={picked.exercise.name} onClose={() => setMenu(null)}>
        {at > 0 && <button className="sheet-item" onClick={() => move(at, -1)}><Icon name="up" />Move up</button>}
        {at < items.length - 1 && <button className="sheet-item" onClick={() => move(at, 1)}><Icon name="down" />Move down</button>}
        <button className="sheet-item text-danger" onClick={() => { setItems((all) => all.filter((x) => x.key !== picked.key)); setMenu(null); }}><Icon name="trash" />Remove exercise</button>
      </Sheet>
    )}
    {picked && pickedRow && <Sheet title="Set type" onClose={() => setMenu(null)}><SetKinds value={pickedRow.kind} onPick={(kind) => { patchRow(picked.key, pickedRow.key, { kind }); setMenu(null); }} /></Sheet>}
    </>
  );
}
