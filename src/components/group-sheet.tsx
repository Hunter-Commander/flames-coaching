"use client";
import { useState } from "react";
import type { ExerciseSummary } from "@/lib/exercises";
import { groupName } from "@/lib/groups";
import { ExercisePicker } from "./exercise-picker";
import { Icon } from "./icon";
import { Sheet } from "./sheet";
import { Thumb } from "./thumb";

type Choice = { key: string; exercise: ExerciseSummary };
/** Picks the exercises of a superset or giant set, from the routine or new ones. */
export function GroupSheet({ choices, start, editing = false, onDone, onClose }: { choices: Choice[]; start: string[]; editing?: boolean; onDone: (picked: Choice[]) => void; onClose: () => void }) {
  const [list, setList] = useState(choices);
  const [on, setOn] = useState(start);
  const picked = list.filter((c) => on.includes(c.key)), n = picked.length;
  return (
    <Sheet title={editing ? "Change exercises" : "Superset or giant set"} onClose={onClose}>
      <p className="px-1 text-sm text-muted">Pick what to do back to back: 2 for a superset, 3 for a tri-set, 4 or more for a giant set.</p>
      {list.length > 0 && (
        <ul className="-mx-1 mt-3 flex flex-col">
          {list.map((c) => (
            <li key={c.key}><label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5 has-focus-visible:outline-2 has-focus-visible:outline-ink hover:bg-raised">
              <Thumb exercise={c.exercise} className="size-11" /><span className="min-w-0 flex-1 font-medium leading-snug">{c.exercise.name}</span>
              <input type="checkbox" className="sr-only" checked={on.includes(c.key)} onChange={(e) => setOn((all) => (e.target.checked ? [...all, c.key] : all.filter((k) => k !== c.key)))} />
              <span aria-hidden className={`grid size-7 shrink-0 place-items-center rounded-lg ${on.includes(c.key) ? "bg-ink text-bg" : "bg-raised"}`}>{on.includes(c.key) && <Icon name="check" className="size-4" weight={3} />}</span>
            </label></li>
          ))}
        </ul>
      )}
      <div className="sticky bottom-0 mt-3 flex flex-col gap-pair">
        <ExercisePicker className="btn-quiet w-full" label={<><Icon name="plus" className="size-5" />Add another exercise</>} onPick={(exercise) => { const key = crypto.randomUUID(); setList((all) => [...all, { key, exercise }]); setOn((all) => [...all, key]); }} />
        <button type="button" className="btn-primary w-full" disabled={n < 2} onClick={() => onDone(picked)}>{n < 2 ? "Pick at least 2" : `${editing ? "Save" : "Make"} ${groupName(n).toLowerCase()}${n > 3 ? ` of ${n}` : ""}`}</button>
      </div>
    </Sheet>
  );
}
