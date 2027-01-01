"use client";
import { useState, useTransition } from "react";
import { saveTargets } from "@/lib/food-actions";
import { activities, parseNumber, suggestTargets, whole, type Goal, type Macros } from "@/lib/food";
import type { Details } from "@/lib/intake";
import { fromKg, toKg, type Unit } from "@/lib/units";
import { MacroInputs, macroText, noMacros, readMacros, type MacroText } from "./food-fields";

const goals: [Goal, string][] = [["lose", "Lose fat"], ["keep", "Stay the same"], ["gain", "Build muscle"]];

export function TargetsForm({ unit, details, weight, current, coach }: { unit: Unit; details: Details | null; weight?: number; current: Macros | null; coach?: string }) {
  const [sex, setSex] = useState<"male" | "female" | null>(details?.sex ?? null);
  const [age, setAge] = useState(details ? String(details.age) : "");
  const inches = details && Math.round(details.cm / 2.54);
  const [cm, setCm] = useState(details ? String(Math.round(details.cm)) : "");
  const [ft, setFt] = useState(inches ? String(Math.floor(inches / 12)) : "");
  const [inch, setInch] = useState(inches ? String(inches % 12) : "");
  const [body, setBody] = useState(weight ? String(fromKg(weight, unit)) : "");
  const [activity, setActivity] = useState<string>(details?.activity ?? "light");
  const [goal, setGoal] = useState<Goal>(details?.goal ?? "keep");
  const [targets, setTargets] = useState<MacroText>(current ? macroText(current) : noMacros);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, begin] = useTransition();

  function work() {
    const height = unit === "kg" ? parseNumber(cm) ?? 0 : ((parseNumber(ft) ?? 0) * 12 + (parseNumber(inch) ?? 0)) * 2.54;
    const years = parseNumber(age) ?? 0, kg = toKg(parseNumber(body) ?? 0, unit);
    setNote("");
    if (!sex) return setError("Choose male or female. The formula has a version for each.");
    if (years < 18) return setError("This estimate only works for adults, 18 and over. You can still type your own targets below.");
    if (years > 100 || height < 120 || height > 230 || kg < 30 || kg > 300) return setError("Check your age, height and weight.");
    setError("");
    const t = suggestTargets({ sex, age: years, cm: height, kg, goal, activity: activities.find((a) => a.id === activity)!.factor });
    setTargets(macroText(t));
    setNote(t.held ? "Your weight is already low for your height, so this keeps it steady instead of cutting." : "Filled in below. Change anything you like, then save.");
  }
  const digits = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => set(e.target.value.replace(/[^\d.,]/g, ""));
  const m = readMacros(targets), sum = m.protein * 4 + m.carbs * 4 + m.fat * 9;
  const chip = "chip w-full justify-center !bg-raised aria-pressed:!bg-ink";
  return (
    <div className="grid gap-4 md:grid-cols-2 md:items-start">
      <section className="panel flex flex-col gap-5 p-edge">
        <div><h2>Work it out for me</h2><p className="mt-1 text-muted">Changes here are only used for the sum. To save them, open About you in Settings.</p></div>
        <div role="group" aria-label="Goal" className="grid grid-cols-3 gap-3">{goals.map(([g, label]) => <button key={g} type="button" className={`${chip} !h-auto min-h-13 !whitespace-normal !px-3 py-2 leading-tight`} aria-pressed={goal === g} onClick={() => setGoal(g)}>{label}</button>)}</div>
        <div role="group" aria-label="Sex" className="grid grid-cols-2 gap-3">{(["male", "female"] as const).map((s) => <button key={s} type="button" className={`${chip} capitalize`} aria-pressed={sex === s} onClick={() => setSex(s)}>{s}</button>)}</div>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">Age<input className="field" inputMode="numeric" maxLength={3} value={age} onChange={digits(setAge)} /></label>
          <label className="flex flex-col gap-1.5">Weight ({unit})<input className="field" inputMode="decimal" maxLength={6} value={body} onChange={digits(setBody)} /></label>
          {unit === "kg" ? <label className="col-span-2 flex flex-col gap-1.5">Height (cm)<input className="field" inputMode="decimal" maxLength={5} value={cm} onChange={digits(setCm)} /></label> : (
            <>
              <label className="flex flex-col gap-1.5">Height (ft)<input className="field" inputMode="numeric" maxLength={1} value={ft} onChange={digits(setFt)} /></label>
              <label className="flex flex-col gap-1.5">and inches<input className="field" inputMode="decimal" maxLength={4} value={inch} onChange={digits(setInch)} /></label>
            </>
          )}
        </div>
        <label className="flex flex-col gap-1.5">A usual week<select className="field" value={activity} onChange={(e) => setActivity(e.target.value)}>{activities.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        {error && <p role="alert" className="text-danger">{error}</p>}
        <button type="button" className="btn-primary" onClick={work}>Work out targets</button>
        {note && <p role="status">{note}</p>}
      </section>
      <form className="panel flex flex-col gap-5 p-edge" onSubmit={(e) => {
        e.preventDefault();
        begin(async () => {
          const r = await saveTargets(m).catch((x) => { if (String(x?.digest ?? "").startsWith("NEXT_REDIRECT")) throw x; return { ok: false as const, error: "Couldn't save. Check your connection and try again." }; });
          if (r && !r.ok) setError(r.error);
        });
      }}>
        <div><h2>Your targets</h2>{coach && <p className="mt-1 text-muted">{coach} set these. If you save your own, {coach} sees the change.</p>}</div>
        <MacroInputs value={targets} onChange={setTargets} />
        {m.kcal > 0 && Math.abs(sum - m.kcal) > m.kcal * 0.08 && sum > 0 && <p className="text-muted">These macros add up to {whole(sum)} kcal, not {whole(m.kcal)}.</p>}
        <button className="btn-primary" disabled={busy}>Save targets</button>
        <p className="text-sm text-muted">An estimate, not medical advice. If you&apos;re pregnant, have a health condition, or have had an eating disorder, set targets with a doctor or dietitian.</p>
      </form>
    </div>
  );
}
