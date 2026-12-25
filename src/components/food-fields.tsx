"use client";
import { parseNumber, whole, type Macros } from "@/lib/food";
import { Icon } from "./icon";

/** Number box with minus and plus. Steps by 10 for grams and by a half for everything else. */
export function AmountField({ value, onChange, unit }: { value: string; onChange: (v: string) => void; unit: string }) {
  const by = unit === "g" || unit === "ml" ? 10 : 0.5;
  const step = (d: 1 | -1) => onChange(String(Math.max(0, Math.round(((parseNumber(value) ?? 0) + d * by) * 100) / 100)));
  const button = "grid size-14 shrink-0 place-items-center rounded-xl bg-raised transition hover:brightness-125 active:scale-95";
  return (
    <div className="flex items-center gap-2">
      <button type="button" className={button} aria-label="Less" onClick={() => step(-1)}><Icon name="minus" weight={2.6} /></button>
      <label className="flex min-w-0 flex-1 flex-col items-center">
        <input className="figure w-full bg-transparent text-center text-6xl focus:outline-none" inputMode="decimal" aria-label="Amount" maxLength={7} value={value} onFocus={(e) => e.target.select()} onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ""))} />
        <span className="line-clamp-1 text-sm text-muted">{unit}</span>
      </label>
      <button type="button" className={button} aria-label="More" onClick={() => step(1)}><Icon name="plus" weight={2.6} /></button>
    </div>
  );
}

export function MacroLine({ macros }: { macros: Macros }) {
  return (
    <dl className="grid grid-cols-4 divide-x divide-line rounded-xl bg-raised py-3 text-center" aria-live="polite">
      {([["kcal", "Calories", ""], ["protein", "Protein", " g"], ["carbs", "Carbs", " g"], ["fat", "Fat", " g"]] as const).map(([k, label, g]) => (
        <div key={k}><dd className="figure text-2xl">{whole(macros[k])}{g}</dd><dt className="mt-1 text-sm text-muted">{label}</dt></div>
      ))}
    </dl>
  );
}

const fields = [["kcal", "Calories (kcal)"], ["protein", "Protein (g)"], ["carbs", "Carbs (g)"], ["fat", "Fat (g)"]] as const;
export type MacroText = Record<keyof Macros, string>;
export const noMacros: MacroText = { kcal: "", protein: "", carbs: "", fat: "" };
export const macroText = (m: Macros): MacroText => ({ kcal: String(Math.round(m.kcal)), protein: String(Math.round(m.protein)), carbs: String(Math.round(m.carbs)), fat: String(Math.round(m.fat)) });
/** Empty boxes count as 0. */
export const readMacros = (t: MacroText): Macros => ({ kcal: parseNumber(t.kcal) ?? 0, protein: parseNumber(t.protein) ?? 0, carbs: parseNumber(t.carbs) ?? 0, fat: parseNumber(t.fat) ?? 0 });
export function MacroInputs({ value, onChange }: { value: MacroText; onChange: (v: MacroText) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {fields.map(([k, label]) => (
        <label key={k} className="flex flex-col gap-1.5">{label}<input className="field" inputMode="decimal" maxLength={7} required={k === "kcal"} value={value[k]} onChange={(e) => onChange({ ...value, [k]: e.target.value.replace(/[^\d.,]/g, "") })} /></label>
      ))}
    </div>
  );
}
