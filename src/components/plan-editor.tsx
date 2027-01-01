"use client";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { savePlan, setExerciseUnit } from "@/lib/actions";
import { dropDraft, readDraft, writeDraft } from "@/lib/draft";
import type { ExerciseSummary } from "@/lib/exercises";
import { groupName, groupsOf, moveGroup, moveOne, release, ungroup, without } from "@/lib/groups";
import type { PlanInput } from "@/lib/plan-input";
import type { PlanSet } from "@/lib/plan-sets";
import { plural, type Schedule } from "@/lib/schedule";
import type { SetKind } from "@/lib/schema";
import { fromKg, toKg, type Unit, type Units } from "@/lib/units";
import { ExercisePicker } from "./exercise-picker";
import { GroupSheet } from "./group-sheet";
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
type Item = { key: string; exercise: ExerciseSummary; rows: Row[]; linked: boolean };
const newRows = (): Row[] => [0, 1, 2].map(() => ({ key: crypto.randomUUID(), kind: "work", weight: "", kg: null, reps: "10", rest: "90" }));
/** The rest after each round of a group, set by set. */
const roundRest = (group: Item[], i: number) => String(Math.max(...group.map((e) => number((e.rows[i] ?? e.rows[e.rows.length - 1]).rest) || 0)));
/** Gives every exercise in a group the same rounds, and moves the rest to the last one. */
const even = (group: Item[], restFrom = group): Item[] => {
  if (group.length < 2) return group;
  const n = Math.max(...group.map((e) => e.rows.length));
  return group.map((e, at) => ({ ...e, rows: Array.from({ length: n }, (_, i) => ({ ...(e.rows[i] ?? { ...e.rows[e.rows.length - 1], key: crypto.randomUUID() }), rest: at < group.length - 1 ? "0" : roundRest(restFrom, i) })) }));
};
/** After exercises move in or out of groups: tidies each group, and gives back their rest to the ones now on their own. */
const settle = (before: Item[], after: Item[]) => ungroup(groupsOf(after).map((g) => {
  const was = groupsOf(before).find((x) => x.length > 1 && x.some((e) => g.some((now) => now.key === e.key)));
  return !was || g.length > 1 ? even(g, was) : [{ ...g[0], rows: g[0].rows.map((r, i) => ({ ...r, rest: roundRest(was, i) })) }];
}));
const grid = "grid items-center gap-1.5 sm:gap-3";
const wide = `${grid} grid-cols-[2.25rem_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_2.25rem] sm:grid-cols-[3rem_7rem_7rem_7rem_2.75rem]`;
const slim = `${grid} grid-cols-[2.25rem_minmax(0,1fr)_minmax(0,1fr)_2.25rem] sm:grid-cols-[3rem_7rem_7rem_2.75rem]`;
const cell = "h-11 w-full min-w-0 rounded-lg bg-raised text-center font-semibold tabular-nums placeholder:font-normal placeholder:text-muted";

/** With `forClients`, a coach's routine: sets, reps and rest only. Clients pick their own weights, and the coach plans days when sending it. */
export function PlanEditor({ id, name: initialName, items: initial, unit: mainUnit, units: initialUnits = {}, schedule = null, today, coach, forClients = false, owner, save = savePlan.bind(null, id), done = "Save routine", back = "/plans" }: {
  id: string | null; name: string; items: { exercise: ExerciseSummary; sets: PlanSet[]; linked?: boolean }[]; unit: Unit; units?: Units; schedule?: Schedule | null; today: string; coach?: string; forClients?: boolean; owner: string;
  /** For a routine kept somewhere else than the list: how it's saved, what the button says and where Cancel goes. */
  save?: (input: PlanInput) => ReturnType<typeof savePlan>; done?: string; back?: string;
}) {
  const [name, setName] = useState(initialName);
  const [units, setUnits] = useState(initialUnits);
  const unitOf = (i: { exercise: ExerciseSummary }) => units[i.exercise.slug] ?? mainUnit;
  const [items, setItems] = useState<Item[]>(() => initial.map((item, i) => ({ key: String(i), exercise: item.exercise, linked: !!item.linked, rows: item.sets.map((s, j) => ({
    key: `${i}-${j}`, kind: s.kind, kg: s.weight, weight: s.weight === null ? "" : String(fromKg(s.weight, unitOf(item))), reps: String(s.reps), rest: String(s.restSeconds),
  })) })));
  const [when, setWhen] = useState(() => scheduleText(schedule, today));
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  // Open sheet: an exercise's menu, or with `row`, that set's type.
  const [menu, setMenu] = useState<{ item: string; row?: string; group?: boolean } | null>(null);
  // Picking exercises for a group: the ones ticked to begin with.
  const [grouping, setGrouping] = useState<{ start: string[]; editing: boolean } | null>(null);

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
  const blocks = groupsOf(items);
  const arrange = (next: Item[] | null) => { if (next) setItems(settle(items, next)); setMenu(null); };
  /** A round is one set of every exercise in the group. */
  const addRound = (group: Item[]) => setItems((all) => all.map((i) => (group.some((e) => e.key === i.key) ? { ...i, rows: [...i.rows, { ...i.rows[i.rows.length - 1], key: crypto.randomUUID() }] } : i)));
  const removeRow = (item: Item, n: number) => {
    const group = blocks.find((g) => g.includes(item))!;
    setItems((all) => all.map((i) => (group.some((e) => e.key === i.key) ? { ...i, rows: i.rows.filter((_, x) => x !== n || i.rows.length === 1) } : i)));
  };
  /** Pulls the picked exercises together where the first of them stands. */
  const makeGroup = (chosen: { key: string; exercise: ExerciseSummary }[]) => {
    const members = chosen.map((c) => items.find((i) => i.key === c.key) ?? { ...c, rows: newRows(), linked: false });
    const rest = blocks.flatMap((g) => {
      const left = g.filter((i) => !members.includes(i)), here = g.includes(members[0]);
      // Someone taken out of a group stands on their own after it.
      const alone = left.length < g.length ? left.map((i) => [i]) : [left];
      return (here ? [members, ...alone] : alone).filter((x) => x.length);
    });
    setItems(settle(items, ungroup(rest.includes(members) ? rest : [...rest, members])));
    setGrouping(null);
  };
  const picked = items.find((i) => i.key === menu?.item), pickedGroup = blocks.find((g) => picked && g.includes(picked)) ?? [], pickedRow = picked?.rows.find((r) => r.key === menu?.row);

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
      const result = await save({
        name, schedule: planned, items: items.map((i) => ({ slug: i.exercise.slug, linked: i.linked, sets: i.rows.map((r) => ({
          kind: r.kind, weight: r.kg, reps: +r.reps, restSeconds: +r.rest,
        })) })),
      }).catch((e) => { unstable_rethrow(e); return { ok: false as const, error: "Couldn't save. Check your connection. Your routine is kept on this device." }; });
      if (result && !result.ok) { sent.current = false; setError(result.error); }
    });
  }

  const card = (item: Item, group: Item[]) => {
    const unit = unitOf(item), grouped = group.length > 1, resting = !grouped || item === group[group.length - 1];
    let work = 0;
    return (
      <li key={item.key} aria-label={item.exercise.name} className={`flex flex-col gap-3 p-edge ${grouped ? "" : "panel"}`}>
        <div className="-mr-2 flex items-center gap-3"><Thumb exercise={item.exercise} /><p className="min-w-0 flex-1 font-medium">{item.exercise.name}</p>
          <button type="button" className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-raised hover:text-ink" aria-label={`Options for ${item.exercise.name}`} onClick={() => setMenu({ item: item.key })}><Icon name="more" weight={2.6} /></button></div>
        <div className={`${cols} text-center text-sm text-muted`}><span aria-hidden>Set</span>{!forClients && <UnitToggle type="button" unit={unit} exercise={item.exercise.name} onClick={() => switchUnit(item, otherUnit(unit))} />}<span aria-hidden>Reps</span><span aria-hidden className="whitespace-nowrap">Rest (s)</span><span /></div>
        <ol className="-mt-1 flex flex-col gap-3">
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
                {resting ? input("rest", "rest in seconds", { maxLength: 3, required: true }) : <span className="text-center text-sm text-muted">No rest</span>}
                <button type="button" className="grid h-11 place-items-center rounded-lg text-muted hover:text-ink disabled:opacity-30" disabled={item.rows.length === 1} aria-label={grouped ? `Remove round ${i + 1}` : `Remove set ${i + 1}`} onClick={() => removeRow(item, i)}><Icon name="close" className="size-5" /></button>
              </li>
            );
          })}
        </ol>
        <div className="flex flex-wrap gap-pair empty:hidden">
          {!grouped && <button type="button" className="btn-quiet !min-h-11 flex-1 whitespace-nowrap !px-3 sm:flex-none" disabled={item.rows.length >= 20} onClick={() => patchRows(item.key, (rows) => [...rows, { ...rows[rows.length - 1], key: crypto.randomUUID() }])}><Icon name="plus" className="size-5" />Add set</button>}
          {item.rows.some((r) => !alike(r, item.rows[0])) && <button type="button" className="btn-text !min-h-11 whitespace-nowrap !px-3" onClick={() => patchRows(item.key, (rows) => rows.map((r) => copy(rows[0], r)))}>Make all like set 1</button>}
        </div>
      </li>
    );
  };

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
            {blocks.map((group) => (group.length === 1 ? card(group[0], group) : (
              <li key={group[0].key} aria-label={groupName(group.length)} className="panel overflow-hidden">
                <div className="flex items-center gap-3 bg-raised py-2 pl-edge pr-2">
                  <Icon name="link" className="size-5 shrink-0" />
                  <div className="min-w-0 flex-1"><p className="font-semibold leading-snug">{groupName(group.length)}</p><p className="text-sm text-muted">{plural(group[0].rows.length, "round")}, rest after each one</p></div>
                  <button type="button" className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:text-ink" aria-label={`Options for ${groupName(group.length).toLowerCase()} with ${group[0].exercise.name}`} onClick={() => setMenu({ item: group[0].key, group: true })}><Icon name="more" weight={2.6} /></button>
                </div>
                <ol className="divide-y divide-line">{group.map((item) => card(item, group))}</ol>
                <div className="border-t border-line p-edge pt-3"><button type="button" className="btn-quiet !min-h-11 w-full sm:w-auto" disabled={group.some((i) => i.rows.length >= 20)} onClick={() => addRound(group)}><Icon name="plus" className="size-5" />Add round</button></div>
              </li>
            )))}
          </ol>
        </>
      )}
      <div className="flex flex-col gap-pair sm:flex-row">
      <ExercisePicker onPick={(exercise) => setItems((all) => [...all, {
        key: crypto.randomUUID(), exercise, rows: newRows(), linked: false,
      }])} />
        {forClients && <button type="button" className="btn-quiet w-full sm:w-auto" onClick={() => setGrouping({ start: [], editing: false })}><Icon name="link" className="size-5" />Superset or giant set</button>}
      </div>
      {forClients ? null : coach ? <p className="text-muted">{coach} sent you this and picks its days.</p> : <ScheduleFields value={when} onChange={setWhen} hint="Pick days to put this in your weekly split. Leave them empty to do it any day." />}
      {error && <p role="alert" className="text-danger">{error}</p>}
      <div className="flex gap-pair">
        <button className="btn-primary flex-1 sm:flex-none" disabled={busy}>{busy ? "Saving…" : done}</button>
        <Link href={back} className="btn-text" onClick={() => { sent.current = true; }}>Cancel</Link>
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
    {picked && menu?.group && (
      <Sheet title={groupName(pickedGroup.length)} onClose={() => setMenu(null)}>
        {forClients && <button className="sheet-item" onClick={() => { setGrouping({ start: pickedGroup.map((e) => e.key), editing: true }); setMenu(null); }}><Icon name="edit" />Add or change exercises</button>}
        {moveGroup(items, picked, -1) && <button className="sheet-item" onClick={() => arrange(moveGroup(items, picked, -1))}><Icon name="up" />Move up</button>}
        {moveGroup(items, picked, 1) && <button className="sheet-item" onClick={() => arrange(moveGroup(items, picked, 1))}><Icon name="down" />Move down</button>}
        <button className="sheet-item" onClick={() => arrange(items.map((i) => (pickedGroup.includes(i) ? { ...i, linked: false } : i)))}><Icon name="close" />Split into single exercises</button>
        <button className="sheet-item text-danger" onClick={() => arrange(without(items, (i) => pickedGroup.includes(i)))}><Icon name="trash" />Remove all {pickedGroup.length} exercises</button>
      </Sheet>
    )}
    {picked && !menu?.row && !menu?.group && (
      <Sheet title={picked.exercise.name} onClose={() => setMenu(null)}>
        {forClients && pickedGroup.length === 1 && <button className="sheet-item" onClick={() => { setGrouping({ start: [picked.key], editing: false }); setMenu(null); }}><Icon name="link" />Superset with another exercise</button>}
        {moveOne(items, picked, -1) && <button className="sheet-item" onClick={() => arrange(moveOne(items, picked, -1))}><Icon name="up" />Move up</button>}
        {moveOne(items, picked, 1) && <button className="sheet-item" onClick={() => arrange(moveOne(items, picked, 1))}><Icon name="down" />Move down</button>}
        {pickedGroup.length > 1 && <button className="sheet-item" onClick={() => arrange(release(items, picked))}><Icon name="close" />Take out of the {groupName(pickedGroup.length).toLowerCase()}</button>}
        <button className="sheet-item text-danger" onClick={() => arrange(without(items, (i) => i === picked))}><Icon name="trash" />Remove exercise</button>
      </Sheet>
    )}
    {grouping && <GroupSheet editing={grouping.editing} start={grouping.start} onClose={() => setGrouping(null)} onDone={makeGroup}
      choices={blocks.filter((g) => g.length === 1 || (grouping.editing && g.some((i) => grouping.start.includes(i.key)))).flat()} />}
    {picked && pickedRow && <Sheet title="Set type" onClose={() => setMenu(null)}><SetKinds value={pickedRow.kind} onPick={(kind) => { patchRow(picked.key, pickedRow.key, { kind }); setMenu(null); }} /></Sheet>}
    </>
  );
}
