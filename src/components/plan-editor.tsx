"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { savePlan } from "@/lib/actions";
import type { ExerciseSummary } from "@/lib/exercises";
import { Icon } from "./icon";
import type { Schedule } from "@/lib/schedule";
import { ExercisePicker } from "./exercise-picker";
import { readSchedule, ScheduleFields, scheduleText, WEEKS_ERROR } from "./schedule-fields";

type Item = { exercise: ExerciseSummary; sets: number | string; reps: number | string; restSeconds: number | string };
const fields = [["sets", "Sets", 1, 20], ["reps", "Reps", 1, 100], ["restSeconds", "Rest (s)", 0, 900]] as const;

export function PlanEditor({ id, name: initialName, items: initial, schedule = null, today, coach, days = true }: { id: string | null; name: string; items: Item[]; schedule?: Schedule | null; today: string; coach?: string; days?: boolean }) {
  const [name, setName] = useState(initialName);
  const [items, setItems] = useState(() => initial.map((item, key) => ({ ...item, key: String(key) })));
  const [when, setWhen] = useState(() => scheduleText(schedule, today));
  const [error, setError] = useState("");
  const [busy, start] = useTransition();

  const patch = (key: string, change: Partial<Item>) =>
    setItems((all) => all.map((i) => (i.key === key ? { ...i, ...change } : i)));
  const move = (from: number, by: number) => setItems((all) => {
    const next = [...all];
    next.splice(from + by, 0, ...next.splice(from, 1));
    return next;
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!items.length) return setError("Add at least one exercise.");
    const planned = readSchedule(when);
    if (when.days.length && !planned) return setError(WEEKS_ERROR);
    setError("");
    start(async () => {
      const result = await savePlan(id, {
        name, schedule: planned, items: items.map((i) => ({ slug: i.exercise.slug, sets: +i.sets, reps: +i.reps, restSeconds: +i.restSeconds })),
      });
      if (result && !result.ok) setError(result.error);
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <label className="flex flex-col gap-1.5">Name
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} placeholder="Push day" />
      </label>
      {items.length > 0 && (
        <ol className="flex flex-col gap-3">
          {items.map((item, i) => (
            <li key={item.key} className="panel flex flex-wrap items-end justify-between gap-x-3 gap-y-2 p-edge">
              <p className="w-full font-medium">{item.exercise.name}</p>
              <div className="flex w-full gap-2 sm:w-auto">
                {fields.map(([field, label, min, max]) => (
                  <label key={field} className="flex flex-1 flex-col sm:w-20 sm:flex-none gap-1 text-sm text-muted">{label}
                    <input className="field text-ink tabular-nums" type="number" inputMode="numeric" required min={min} max={max}
                      value={item[field]} onChange={(e) => patch(item.key, { [field]: e.target.value })} />
                  </label>
                ))}
              </div>
              <div className="-ml-3 flex sm:ml-0">
                <button type="button" className="btn-text" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${item.exercise.name} up`}><Icon name="up" className="size-5" /></button>
                <button type="button" className="btn-text" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${item.exercise.name} down`}><Icon name="down" className="size-5" /></button>
                <button type="button" className="btn-text" onClick={() => setItems((all) => all.filter((x) => x.key !== item.key))} aria-label={`Remove ${item.exercise.name}`}>Remove</button>
              </div>
            </li>
          ))}
        </ol>
      )}
      <ExercisePicker onPick={(exercise) => setItems((all) => [...all, { key: crypto.randomUUID(), exercise, sets: 3, reps: 10, restSeconds: 90 }])} />
      {!days ? null : coach ? <p className="text-muted">{coach} sent you this and picks its days.</p> : <ScheduleFields value={when} onChange={setWhen} hint="Pick days to put this in your weekly split. Leave them empty to do it any day." />}
      {error && <p role="alert" className="text-danger">{error}</p>}
      <div className="flex gap-2">
        <button className="btn-primary flex-1 sm:flex-none" disabled={busy}>{busy ? "Saving…" : "Save routine"}</button>
        <Link href="/plans" className="btn-text">Cancel</Link>
      </div>
    </form>
  );
}
