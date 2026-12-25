"use client";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { changeAmount, copyYesterday, deleteEntry, saveMeal } from "@/lib/food-actions";
import { formatAmount, mealNames, MEALS, parseNumber, scale, total, whole, type Food, type Macros, type Meal } from "@/lib/food";
import { AmountField, MacroLine } from "./food-fields";
import { FoodPicker, type Recent, type Saved } from "./food-picker";
import { Icon } from "./icon";
import { Sheet } from "./sheet";

export type Entry = Macros & { id: string; meal: Meal; name: string; amount: number; unit: string };
type Props = { day: string; entries: Entry[]; recents: Recent[]; own: Food[]; saved: Saved[]; start?: Meal };

export function Meals({ day, entries, recents, own, saved, start }: Props) {
  const router = useRouter(), path = usePathname();
  const [adding, setAdding] = useState<Meal | null>(start ?? null);
  const [menu, setMenu] = useState<Meal | null>(null);
  const [editing, setEditing] = useState<Entry | null>(null);
  return (
    <>
      <div className="panel divide-y divide-line overflow-hidden">
        {MEALS.map((meal) => {
          const list = entries.filter((e) => e.meal === meal), sum = total(list);
          const round = "grid size-11 shrink-0 place-items-center rounded-full hover:bg-raised";
          return (
            <section key={meal} className="py-1" aria-label={mealNames[meal]}>
              <div className="flex items-center pl-4 pr-1.5">
                <h2 className="flex-1 !text-lg">{mealNames[meal]}</h2>
                {list.length > 0 && <span className="mr-1 text-sm tabular-nums text-muted">{whole(sum.kcal)} kcal</span>}
                <button className={`${round} text-muted hover:text-ink`} aria-label={`Options for ${mealNames[meal]}`} onClick={() => setMenu(meal)}><Icon name="more" weight={3.4} /></button>
                <button className={`${round} text-link`} aria-label={`Add food to ${mealNames[meal]}`} onClick={() => setAdding(meal)}><Icon name="plus" className="size-6" /></button>
              </div>
              {list.length > 0 && <ul className="pb-1.5">
                {list.map((e) => (
                  <li key={e.id}>
                    <button className="flex min-h-11 w-full items-center gap-4 px-4 py-1 text-left leading-tight hover:bg-raised" onClick={() => setEditing(e)}>
                      <span className="min-w-0 flex-1"><span className="line-clamp-2">{e.name}</span><span className="block text-sm text-muted">{formatAmount(e.amount, e.unit)}, {whole(e.protein)} g protein</span></span>
                      <span className="tabular-nums">{whole(e.kcal)}</span>
                    </button>
                  </li>
                ))}
              </ul>}
            </section>
          );
        })}
      </div>
      {adding && <FoodPicker where={{ day, meal: adding }} recents={recents} own={own} saved={saved} onClose={() => { setAdding(null); if (start) router.replace(path); }} />}
      {menu && <MealMenu where={{ day, meal: menu }} empty={!entries.some((e) => e.meal === menu)} onClose={() => setMenu(null)} />}
      {editing && <EditEntry entry={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

const offline = () => ({ ok: false as const, error: "Couldn't save. Check your connection and try again." });

function MealMenu({ where, empty, onClose }: { where: { day: string; meal: Meal }; empty: boolean; onClose: () => void }) {
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, begin] = useTransition();
  const run = (job: () => Promise<{ ok: true } | { ok: false; error: string }>) => begin(async () => {
    const r = await job().catch(offline);
    if (r.ok) onClose(); else setError(r.error);
  });
  return (
    <Sheet title={naming ? "Save as a meal" : mealNames[where.meal]} onClose={onClose}>
      {error && <p role="alert" className="py-2 text-danger">{error}</p>}
      {naming ? (
        <form className="flex flex-col gap-4 pt-2" onSubmit={(e) => { e.preventDefault(); run(() => saveMeal(where, name)); }}>
          <label className="flex flex-col gap-1.5">Name<input className="field" autoFocus required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="Usual breakfast" /></label>
          <button className="btn-light" disabled={busy}>Save meal</button>
        </form>
      ) : (
        <>
          <button className="sheet-item" disabled={busy} onClick={() => run(() => copyYesterday(where))}><Icon name="back" />Copy from the day before</button>
          {!empty && <button className="sheet-item" onClick={() => setNaming(true)}><Icon name="plus" />Save as a meal to reuse</button>}
        </>
      )}
    </Sheet>
  );
}

function EditEntry({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  const [text, setText] = useState(String(Math.round(entry.amount * 100) / 100));
  const [error, setError] = useState("");
  const [busy, begin] = useTransition();
  const n = parseNumber(text);
  const run = (job: () => Promise<{ ok: true } | { ok: false; error: string }>) => begin(async () => {
    const r = await job().catch(offline);
    if (r.ok) onClose(); else setError(r.error);
  });
  return (
    <Sheet title={entry.name} onClose={onClose}>
      <form className="flex flex-col gap-5 pt-3" onSubmit={(e) => { e.preventDefault(); run(() => changeAmount(entry.id, n ?? 0)); }}>
        <AmountField value={text} onChange={setText} unit={entry.unit} />
        <MacroLine macros={scale(entry, (n ?? 0) / entry.amount)} />
        {error && <p role="alert" className="text-danger">{error}</p>}
        <button className="btn-light" disabled={busy || !n}>Save</button>
        <button type="button" className="btn-text !text-danger" disabled={busy} onClick={() => run(() => deleteEntry(entry.id))}>Delete from this day</button>
      </form>
    </Sheet>
  );
}
