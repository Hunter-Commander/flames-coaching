"use client";
import { useState, useTransition } from "react";
import { addFood, addFoods, createFood, deleteFood, deleteSavedMeal, logSavedMeal, lookUpBarcode, quickAdd, repeatEntry, type Place } from "@/lib/food-actions";
import { fill, useFoods, type Line, type Pick } from "@/lib/use-foods";
import { formatAmount, macrosFor, mealNames, parseNumber, total, whole, type Food, type Macros, type MealItem } from "@/lib/food";
import { BarcodeScanner } from "./barcode-scanner";
import { AmountField, MacroInputs, MacroLine, macroText, noMacros, readMacros, type MacroText } from "./food-fields";
import { Icon } from "./icon";
import { Sheet } from "./sheet";
import { Tabs, TabsList, TabsPanel, TabsTab } from "./tabs";

export type Recent = Macros & { id: string; foodKey: string | null; name: string; amount: number; unit: string; food?: Food };
export type Saved = { id: string; name: string; items: MealItem[] };
type Result = { ok: true } | { ok: false; error: string };
type Props = { where: Place; recents: Recent[]; own: Food[]; saved: Saved[]; onClose: () => void };
const lists = { recent: "Recent", meals: "Meals", own: "My foods" } as const;
/** What one tap of the first unit gives, for list rows. */
const firstUnit = (f: Food) => (f.units[0].label === "g" || f.units[0].label === "ml" ? { n: 100, unit: f.units[0].label } : { n: 1, unit: f.units[0].label });

export function FoodPicker({ where, recents, own, saved, onClose }: Props) {
  const [view, setView] = useState<{ type: "list" } | { type: "food"; food: Food; amount?: number; unit?: string } | { type: "quick" } | { type: "new"; name?: string; code?: string } | { type: "scan" }>({ type: "list" });
  const [list, setList] = useState<keyof typeof lists>("recent");
  const [q, setQ] = useState("");
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, begin] = useTransition();
  const query = q.trim(), { lines, failed, ready } = useFoods(q, own);
  const [picked, setPicked] = useState<Record<string, string>>({}); // Another match chosen for a line, by line.

  const run = (job: () => Promise<Result>, ok: string) => begin(async () => {
    const r = await job().catch(() => ({ ok: false as const, error: "Couldn't save. Check your connection and try again." }));
    setNote(r.ok ? { text: ok } : { text: r.error, bad: true });
    if (r.ok) { setView({ type: "list" }); setQ(""); }
  });
  const [scan, setScan] = useState(0); // A new number restarts the camera.
  const lookUp = (text: string, format?: string) => begin(async () => {
    const r = await lookUpBarcode(text, format).catch(() => ({ found: "offline" as const }));
    setNote(null);
    if (r.found === "yes") return setView({ type: "food", food: r.food });
    if (r.found === "no" || r.found === "partly") {
      setNote({ text: r.found === "no" ? "This product isn't in the list yet. Add it once and your next scan finds it." : "The list has no full nutrition facts for this product. Copy them once and your next scan finds it." });
      return setView({ type: "new", name: r.name, code: r.code });
    }
    setNote({ text: r.found === "bad" ? "That isn't a product barcode. Try again." : "The product list isn't answering. Try again in a moment, or use New food.", bad: true });
    setView({ type: "scan" });
    setScan((n) => n + 1);
  });
  const to = mealNames[where.meal];
  const title = view.type === "food" ? view.food.name : view.type === "quick" ? "Quick add" : view.type === "new" ? "New food" : view.type === "scan" ? "Scan a barcode" : `Add to ${to.toLowerCase()}`;
  const back = view.type !== "list" && <button className="btn-text -ml-2 self-start !min-h-11 !px-2" onClick={() => { setNote(null); setView({ type: "list" }); }}><Icon name="back" className="size-5" />Back to search</button>;

  return (
    <Sheet full title={title} onClose={onClose}>
      {back}
      {note && <p role={note.bad ? "alert" : "status"} className={`mb-2 rounded-xl px-4 py-2.5 ${note.bad ? "bg-raised text-danger" : "bg-done-bg"}`}>{note.text}</p>}
      {view.type === "food" && <FoodForm key={view.food.key} food={view.food} amount={view.amount} unit={view.unit} busy={busy} action={`Add to ${to.toLowerCase()}`}
        onAdd={(n, unit) => run(() => addFood(where, view.food.key, n, unit), `Added ${view.food.name}.`)}
        onDelete={view.food.key.startsWith("own:") ? () => run(() => deleteFood(view.food.key), `Deleted ${view.food.name}. Days you logged it stay the same.`) : undefined} />}
      {view.type === "quick" && <QuickForm own={own} busy={busy} onAdd={(name, m) => run(() => quickAdd(where, { name, ...m }), "Added.")} />}
      {view.type === "new" && <NewFood start={view.name ?? (lines.length === 1 ? lines[0].name : "")} code={view.code} own={own} onSaved={(food) => { setNote(null); setView({ type: "food", food }); }} />}
      {view.type === "scan" && <BarcodeScanner key={scan} busy={busy} onCode={lookUp} />}
      {view.type === "list" && (
        <>
          <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Icon name="search" className="pointer-events-none absolute left-4 top-3 size-6 text-muted" />
            <input className="field !pl-12" type="search" autoFocus value={q} onChange={(e) => { setQ(e.target.value); setNote(null); }} placeholder="2 eggs, 200 g rice" aria-label="Search foods" />
          </div>
          <button className="btn-quiet shrink-0 !px-4" onClick={() => { setNote(null); setView({ type: "scan" }); }}><Icon name="barcode" className="size-6" />Scan</button>
          </div>
          <div className="grid grid-cols-2 gap-pair py-3">
            <button className="btn-quiet !min-h-11" onClick={() => { setNote(null); setView({ type: "quick" }); }}>Quick add</button>
            <button className="btn-quiet !min-h-11" onClick={() => { setNote(null); setView({ type: "new" }); }}>New food</button>
          </div>
          <Tabs value={list} onValueChange={setList} className="flex min-h-0 flex-1 flex-col">
          {!query && <TabsList label="Show" className="mb-2">{(Object.keys(lists) as (keyof typeof lists)[]).map((l) => <TabsTab key={l} value={l}>{lists[l]}</TabsTab>)}</TabsList>}
          <TabsPanel value={list} className="-mx-4 flex-1 overflow-y-auto">
            {query ? (
              <>
                {failed && <p role="alert" className="p-4 text-danger">Search isn&apos;t responding. Check your connection and type again.</p>}
                {lines.length > 1 ? <MealLines lines={lines} picked={picked} onPick={(id, key) => setPicked((p) => ({ ...p, [id]: key }))} busy={busy} action={(n) => `Add ${n} ${n === 1 ? "food" : "foods"} to ${to.toLowerCase()}`}
                  onAdd={(list) => run(() => addFoods(where, list.map((p) => ({ key: p.food.key, n: p.n, unit: p.unit }))), `Added ${list.map((p) => p.food.name).join(", ")}.`)} />
                : lines[0]?.options && <ul className="divide-y divide-line">{lines[0].options.map((f) => <FoodRow key={f.key} food={f} line={lines[0]} onClick={() => { const { n, unit } = fill(lines[0], f); setNote(null); setView({ type: "food", food: f, amount: n, unit }); }} />)}</ul>}
                {ready && lines.length === 1 && !lines[0].options!.length && <p className="p-4 text-muted">No food matches “{lines[0].name}”. Try a simpler word, or add it yourself with New food.</p>}
              </>
            ) : list === "recent" ? (
              recents.length ? <ul className="divide-y divide-line">{recents.map((r) => {
                const food = r.food ?? own.find((f) => f.key === r.foodKey), code = r.foodKey?.startsWith("off:") ? r.foodKey.slice(4) : null;
                const text = <><span className="line-clamp-2 font-medium leading-snug">{r.name}</span><span className="block text-sm text-muted">{formatAmount(r.amount, r.unit)}, {whole(r.kcal)} kcal</span></>;
                return (
                  <li key={r.id} className="flex items-center pr-3">
                    {food ? <button className="min-h-14 min-w-0 flex-1 px-4 py-2 text-left hover:bg-raised" onClick={() => { setNote(null); setView({ type: "food", food, amount: r.amount, unit: r.unit }); }}>{text}</button> : code ? <button className="min-h-14 min-w-0 flex-1 px-4 py-2 text-left hover:bg-raised" disabled={busy} onClick={() => lookUp(code)}>{text}</button> : <div className="min-w-0 flex-1 px-4 py-2">{text}</div>}
                    <button className="grid size-11 shrink-0 place-items-center rounded-full bg-raised hover:brightness-125" disabled={busy} aria-label={`Add ${r.name} again`} onClick={() => run(() => repeatEntry(where, r.id), `Added ${r.name}.`)}><Icon name="plus" className="size-5" weight={2.6} /></button>
                  </li>
                );
              })}</ul> : <p className="p-4 text-muted">Foods you log show up here, so the next time is one tap.</p>
            ) : list === "meals" ? (
              saved.length ? <ul className="divide-y divide-line">{saved.map((m) => (
                <li key={m.id} className="flex items-center gap-1 pl-4 pr-3">
                  <div className="min-w-0 flex-1 py-3"><p className="font-medium">{m.name}</p><p className="text-sm text-muted">{m.items.length} {m.items.length === 1 ? "food" : "foods"}, {whole(total(m.items).kcal)} kcal</p></div>
                  <button className="grid size-11 place-items-center rounded-full text-muted hover:text-danger" disabled={busy} aria-label={`Delete ${m.name}`} onClick={() => run(() => deleteSavedMeal(m.id), `Deleted ${m.name}.`)}><Icon name="trash" className="size-5" /></button>
                  <button className="grid size-11 place-items-center rounded-full bg-raised hover:brightness-125" disabled={busy} aria-label={`Add ${m.name}`} onClick={() => run(() => logSavedMeal(where, m.id), `Added ${m.name}.`)}><Icon name="plus" className="size-5" weight={2.6} /></button>
                </li>
              ))}</ul> : <p className="p-4 text-muted">No saved meals yet. Log a meal, then open its menu and choose “Save as a meal to reuse”.</p>
            ) : own.length ? <ul className="divide-y divide-line">{own.map((f) => <FoodRow key={f.key} food={f} onClick={() => setView({ type: "food", food: f })} />)}</ul>
              : <p className="p-4 text-muted">Add packaged foods or recipes with New food, using the numbers on the label.</p>}
          </TabsPanel>
          </Tabs>
        </>
      )}
    </Sheet>
  );
}

function FoodRow({ food, line, onClick }: { food: Food; line?: Line; onClick: () => void }) {
  // With an amount typed, every row shows that amount, so the numbers can be compared at once.
  const { n, unit } = line ? fill(line, food) : firstUnit(food), m = macrosFor(food, n, unit)!;
  return (
    <li><button className="flex min-h-14 w-full items-center gap-4 px-4 py-2 text-left hover:bg-raised" onClick={onClick}>
      <span className="min-w-0 flex-1"><span className="line-clamp-2 font-medium leading-snug">{food.name}</span><span className="block text-sm text-muted">{formatAmount(n, unit)}, {whole(m.protein)} g protein</span></span>
      <span className="font-medium tabular-nums">{whole(m.kcal)}</span>
    </button></li>
  );
}

/** Several foods typed in one go, each with its best match and a way to pick another. */
function MealLines({ lines, picked, onPick, busy, action, onAdd }: { lines: Line[]; picked: Record<string, string>; onPick: (id: string, key: string) => void; busy: boolean; action: (n: number) => string; onAdd: (list: Pick[]) => void }) {
  const rows = lines.map((line) => { const food = line.options?.find((f) => f.key === picked[line.id]) ?? line.options?.[0]; return { line, pick: food ? fill(line, food) : null }; });
  const list = rows.flatMap((r) => r.pick ?? []), missing = rows.filter((r) => r.line.options && !r.pick);
  return (
    <div className="flex flex-col gap-4 px-4 pb-4">
      <ul className="-mx-4 divide-y divide-line">
        {rows.map(({ line, pick }) => (
          <li key={line.id} className="flex min-h-16 items-center gap-4 px-4 py-2.5">
            {pick ? (
              <>
                <span className="relative min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 font-medium leading-snug"><span className="line-clamp-2">{pick.food.name}</span>{line.options!.length > 1 && <Icon name="hide" className="size-4 text-muted" />}</span>
                  <span className="block text-sm text-muted">{formatAmount(pick.n, pick.unit)}, {whole(pick.macros.protein)} g protein</span>
                  {line.options!.length > 1 && <select className="absolute inset-0 w-full cursor-pointer opacity-0" aria-label={`Match for ${line.name}`} value={pick.food.key} onChange={(e) => onPick(line.id, e.target.value)}>{line.options!.slice(0, 15).map((f) => <option key={f.key} value={f.key}>{f.name}</option>)}</select>}
                </span>
                <span className="font-medium tabular-nums">{whole(pick.macros.kcal)}</span>
              </>
            ) : <span className="text-muted">{line.options ? `No match for “${line.name}”. Try a simpler word.` : "Looking it up…"}</span>}
          </li>
        ))}
      </ul>
      {list.length > 0 && <><MacroLine macros={total(list.map((p) => p.macros))} />
        <button className="btn-primary !min-h-14 text-lg" disabled={busy || rows.some((r) => !r.line.options)} onClick={() => onAdd(list)}>{action(list.length)}</button></>}
      {list.length > 0 && missing.length > 0 && <p className="-mt-2 text-center text-sm text-muted">{missing.map((r) => `“${r.line.name}”`).join(", ")} will be left out.</p>}
    </div>
  );
}

/** Works the numbers out from the name and amount, until you change one yourself. */
function useEstimate(text: string, own: Food[], off = false) {
  const { lines, ready } = useFoods(off ? "" : text, own);
  const [typed, setTyped] = useState<MacroText | null>(null);
  const picks = lines.flatMap((l) => (l.options?.[0] ? [fill(l, l.options[0])] : []));
  const guess = !typed && ready && picks.length === lines.length ? picks : null;
  return { guess, macros: guess ? total(guess.map((p) => p.macros)) : null, text: typed ?? (guess ? macroText(total(guess.map((p) => p.macros))) : noMacros), change: setTyped, reset: () => setTyped(null), edited: !!typed };
}
const Estimate = ({ from }: { from: Pick[] }) => (
  <p role="status" className="rounded-xl bg-raised px-4 py-2.5 text-sm">Filled in from {from.map((p) => `${formatAmount(p.n, p.unit)} ${p.food.name}`).join(" + ")}. Change any number that&apos;s different.</p>
);

function FoodForm({ food, amount, unit: startUnit, busy, action, onAdd, onDelete }: { food: Food; amount?: number; unit?: string; busy: boolean; action: string; onAdd: (n: number, unit: string) => void; onDelete?: () => void }) {
  const known = food.units.some((u) => u.label === startUnit), first = firstUnit(food);
  const [unit, setUnit] = useState(known ? startUnit! : first.unit);
  const [text, setText] = useState(String(known && amount ? Math.round(amount * 100) / 100 : first.n));
  const n = parseNumber(text) ?? 0;
  const grams = (label: string) => {
    const g = food.units.find((u) => u.label === "g" || u.label === "ml"), u = food.units.find((x) => x.label === label);
    return g && u && u !== g ? `${Math.round(u.factor / g.factor)} ${g.label}` : null;
  };
  function pick(next: string) {
    // Keep the same weight when switching to or from grams, so 1 cup becomes its grams.
    const from = food.units.find((u) => u.label === unit)!, target = food.units.find((u) => u.label === next)!;
    setText(String(next === "g" || next === "ml" ? Math.round((n * from.factor) / target.factor) : 1));
    setUnit(next);
  }
  return (
    <form className="flex flex-1 flex-col gap-5 overflow-y-auto pt-2" onSubmit={(e) => { e.preventDefault(); onAdd(n, unit); }}>
      <AmountField value={text} onChange={setText} unit={unit} />
      <div className="flex flex-wrap gap-3" role="group" aria-label="Unit">
        {food.units.map((u) => <button key={u.label} type="button" className="chip !h-auto min-h-11 !whitespace-normal !bg-raised py-1.5 text-left aria-pressed:!bg-ink" aria-pressed={u.label === unit} onClick={() => pick(u.label)}>{u.label === "g" ? "grams" : u.label === "ml" ? "ml" : u.label === "oz" ? "ounces" : u.label}{grams(u.label) !== null && u.label !== "oz" && <span className="opacity-70">&nbsp;{grams(u.label)}</span>}</button>)}
      </div>
      <MacroLine macros={macrosFor(food, n, unit)!} />
      {food.key.startsWith("off:") && <p className="text-sm text-muted">From <a className="underline" href={`https://world.openfoodfacts.org/product/${food.key.slice(4)}`} target="_blank" rel="noopener noreferrer">Open Food Facts</a>, which anyone can edit. Check it against the label.</p>}
      <button className="btn-primary !min-h-14 text-lg" disabled={busy || !n}>{action}</button>
      {onDelete && <button type="button" className="btn-text !text-danger" disabled={busy} onClick={onDelete}>Delete this food</button>}
    </form>
  );
}

function QuickForm({ own, busy, onAdd }: { own: Food[]; busy: boolean; onAdd: (name: string, m: Macros) => void }) {
  const [name, setName] = useState("");
  const { guess, macros, text, change, edited, reset } = useEstimate(name, own);
  return (
    <form className="flex flex-col gap-4 overflow-y-auto pt-2" onSubmit={(e) => { e.preventDefault(); onAdd(name, macros ?? readMacros(text)); }}>
      <p className="text-muted">Type what you ate and the numbers fill themselves in, or enter your own.</p>
      <label className="flex flex-col gap-1.5">Name (optional)<input className="field" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="2 roti and 1 cup dal" /></label>
      {guess ? <Estimate from={guess} /> : edited && name.trim() && <button type="button" className="btn-text self-start !min-h-11 !px-0" onClick={reset}>Work the numbers out for me</button>}
      <MacroInputs value={text} onChange={change} />
      <button className="btn-primary !min-h-14 text-lg" disabled={busy}>Add</button>
    </form>
  );
}

function NewFood({ start, code, own, onSaved }: { start: string; code?: string; own: Food[]; onSaved: (food: Food) => void }) {
  const [name, setName] = useState(start);
  const [serving, setServing] = useState("");
  const [grams, setGrams] = useState("");
  const [error, setError] = useState("");
  const [busy, begin] = useTransition();
  // A scanned product has its own label, so its numbers are never guessed.
  const size = grams.trim() ? `${grams.trim()} g` : /^[\d.½¼¾⅓⅔]/.test(serving.trim()) ? serving.trim() : "";
  const { guess, macros, text, change, edited, reset } = useEstimate(name.trim() && `${size} ${name.replace(/[,;+&\n]/g, " ")}`, own, !!code);
  return (
    <form className="flex flex-col gap-4 overflow-y-auto pt-2" onSubmit={(e) => {
      e.preventDefault();
      begin(async () => {
        const label = serving.trim() || (guess && !grams.trim() ? formatAmount(guess[0].n, guess[0].unit) : "serving"), g = parseNumber(grams) || null, m = macros ?? readMacros(text);
        const r = await createFood({ name, serving: label.slice(0, 40), grams: g, barcode: code, ...m }).catch(() => ({ ok: false as const, error: "Couldn't save. Check your connection and try again." }));
        if (!r.ok) return setError(r.error);
        onSaved({ key: r.key, name: name.trim(), per: m, units: [{ label: label.slice(0, 40), factor: 1 }, ...(g && label !== "g" ? [{ label: "g", factor: 1 / g }] : [])] });
      });
    }}>
      <p className="text-muted">{code ? "Copy the numbers for one serving from the label." : "Enter the name and serving, and the numbers fill themselves in. If you have a label, use its numbers instead."}</p>
      <label className="flex flex-col gap-1.5">Name<input className="field" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="Protein bar" /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5">One serving is<input className="field" maxLength={40} value={serving} onChange={(e) => setServing(e.target.value)} placeholder="1 bar" /></label>
        <label className="flex flex-col gap-1.5">Weight in g<input className="field" inputMode="decimal" maxLength={7} value={grams} onChange={(e) => setGrams(e.target.value.replace(/[^\d.,]/g, ""))} placeholder="Optional" /></label>
      </div>
      {guess ? <Estimate from={guess} /> : edited && !code && <button type="button" className="btn-text self-start !min-h-11 !px-0" onClick={reset}>Work the numbers out for me</button>}
      <MacroInputs value={text} onChange={change} />
      {error && <p role="alert" className="text-danger">{error}</p>}
      <button className="btn-primary !min-h-14 text-lg" disabled={busy}>Save food</button>
    </form>
  );
}
