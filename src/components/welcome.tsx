"use client";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { activities, parseNumber, whole } from "@/lib/food";
import { ADULT, activityDetail, goals, weeklyChange, type Details, type Saved } from "@/lib/intake";
import { saveIntake, skipIntake } from "@/lib/intake-actions";
import { fromKg, toKg, type Unit } from "@/lib/units";
import { useReady } from "@/lib/use-ready";
import { Logo } from "./logo";
import { MealSplit } from "./meal-split";

const STEPS = 5;
const keep = (text: string) => text.replace(/[^\d.,]/g, "");
const inches = (cm: number) => Math.round(cm / 2.54);

function Choice({ name, on, pick, title, detail }: { name: string; on: boolean; pick: () => void; title: string; detail?: string }) {
  return (
    <label className="glass flex min-h-16 cursor-pointer items-center gap-4 rounded-2xl px-5 py-3 transition hover:brightness-125 has-checked:bg-none has-checked:bg-ink has-checked:text-bg has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink">
      <input type="radio" name={name} checked={on} onChange={pick} className="sr-only" />
      <span className="min-w-0 flex-1"><span className="block font-semibold">{title}</span>{detail && <span className={`block text-sm ${on ? "" : "text-muted"}`}>{detail}</span>}</span>
      <span aria-hidden className={`size-5 shrink-0 rounded-full border-2 ${on ? "border-bg bg-bg shadow-[inset_0_0_0_3px_var(--ink)]" : "border-muted"}`} />
    </label>
  );
}

/** A few questions, one screen at a time, ending with a daily nutrition plan. Also where the answers are changed later. */
export function Welcome({ name: first, unit: start, details, weight, coach, replaces }: { name: string; unit: Unit; details: Details | null; weight?: number; coach?: string; replaces: boolean }) {
  // As it was on arrival: saving refreshes the page, which must not turn a first visit into a change.
  const [old] = useState(details);
  const [step, setStep] = useState(0);
  const [name, setName] = useState(first);
  const [age, setAge] = useState(old ? String(old.age) : "");
  const [sex, setSex] = useState(old?.sex ?? null);
  const [unit, setUnit] = useState<Unit>(start);
  const [cm, setCm] = useState(old ? String(Math.round(old.cm)) : "");
  const [ft, setFt] = useState(old ? String(Math.floor(inches(old.cm) / 12)) : "");
  const [inch, setInch] = useState(old ? String(inches(old.cm) % 12) : "");
  const [body, setBody] = useState(weight ? String(fromKg(weight, start)) : "");
  const [activity, setActivity] = useState(old?.activity ?? null);
  const [goal, setGoal] = useState(old?.goal ?? null);
  const [share, setShare] = useState<boolean | null>(old ? old.share : null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<Extract<Saved, { ok: true }> | null>(null);
  const [busy, begin] = useTransition();
  const ready = useReady(), title = useRef<HTMLHeadingElement>(null), moved = useRef(false);
  // Each screen starts at its question, for the eye and for screen readers.
  useEffect(() => { if (moved.current) { scrollTo(0, 0); title.current?.focus({ preventScroll: true }); } }, [step, saved]);

  const height = unit === "kg" ? parseNumber(cm) ?? 0 : ((parseNumber(ft) ?? 0) * 12 + (parseNumber(inch) ?? 0)) * 2.54;
  const kg = toKg(parseNumber(body) ?? 0, unit), years = parseNumber(age) ?? 0;

  function swap(next: Unit) {
    if (next === unit) return;
    if (height && next === "kg") setCm(String(Math.round(height)));
    if (height && next === "lb") { setFt(String(Math.floor(inches(height) / 12))); setInch(String(inches(height) % 12)); }
    if (kg) setBody(String(fromKg(kg, next)));
    setUnit(next);
  }
  /** What still has to be put right on this screen. */
  function problem() {
    if (step === 0) {
      if (!name.trim()) return "Enter your name.";
      if (!Number.isInteger(years) || years < 1 || years > 100) return "Enter your age in years.";
      if (years < 13) return "You need to be 13 or over to use this.";
      if (!sex) return "Choose male or female.";
    }
    if (step === 1 && (height < 120 || height > 230)) return "Check your height.";
    if (step === 1 && (kg < 30 || kg > 300)) return "Check your weight.";
    if (step === 2 && !activity) return "Choose the one that's closest.";
    if (step === 3 && !goal) return "Choose a goal.";
    if (step === 4 && share === null) return "Choose yes or no.";
    return "";
  }
  function next(e: React.FormEvent) {
    e.preventDefault();
    const wrong = problem();
    setError(wrong);
    if (wrong) return;
    moved.current = true;
    if (step < STEPS - 1) return setStep(step + 1);
    begin(async () => {
      const r: Saved = await saveIntake({ name: name.trim(), age: years, sex: sex!, cm: height, kg, activity: activity!, goal: goal!, share: share!, unit })
        .catch(() => ({ ok: false, error: "Couldn't save. Check your connection and try again." }));
      if (r.ok) setSaved(r); else setError(r.error);
    });
  }

  const heading = (text: string, more?: string) => <div><h1 ref={title} tabIndex={-1} className="break-words outline-none">{text}</h1>{more && <p className="mt-2 text-muted">{more}</p>}</div>;
  const number = (label: string, value: string, set: (v: string) => void, rest?: React.ComponentProps<"input">) => (
    <label className="flex min-w-0 flex-col gap-1.5">{label}<input className="field" inputMode="decimal" autoComplete="off" maxLength={5} value={value} onChange={(e) => { set(keep(e.target.value)); setError(""); }} {...rest} /></label>
  );
  const pick = <T,>(set: (v: T) => void, v: T) => () => { set(v); setError(""); };
  const leave = "flex min-h-11 items-center px-2 font-medium text-muted hover:text-ink";

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-8 px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-[calc(0.75rem+env(safe-area-inset-top))]">
      <div className="flex flex-col gap-4">
        <div className="flex min-h-11 items-center justify-between"><Logo />
          {!saved && (old ? <Link href="/settings" className={leave}>Cancel</Link> : <form action={skipIntake}><button className={leave} disabled={!ready}>Skip for now</button></form>)}</div>
        {!saved && <div role="progressbar" aria-label="Questions" aria-valuemin={1} aria-valuemax={STEPS} aria-valuenow={step + 1} aria-valuetext={`Question ${step + 1} of ${STEPS}`} className="grid grid-cols-5 gap-1.5">
          {Array.from({ length: STEPS }, (_, i) => <span key={i} className={`h-1.5 rounded-full transition-colors ${i <= step ? "bg-ink" : "bg-raised"}`} />)}
        </div>}
      </div>
      {saved ? <Plan saved={saved} goal={goal!} unit={unit} heading={heading} changed={!!old} /> : (
        <form noValidate onSubmit={next} className="flex flex-1 flex-col gap-6">
          {/* Anything typed before the page is ready would be lost, so the fields wait for it. */}
          <fieldset disabled={!ready} className="flex min-w-0 flex-col gap-6">
          {step === 0 && (
            <>
              {heading(old ? "About you" : "Let's build your nutrition plan", old ? undefined : "Five quick questions, then you'll see how much to eat each day.")}
              <label className="flex flex-col gap-1.5">Name<input className="field" autoComplete="name" maxLength={80} value={name} onChange={(e) => { setName(e.target.value); setError(""); }} /></label>
              {number("Age", age, setAge, { inputMode: "numeric", maxLength: 3 })}
              <fieldset className="flex flex-col gap-1.5"><legend className="mb-1.5">Sex</legend>
                <div className="grid grid-cols-2 gap-3">{(["male", "female"] as const).map((s) => <Choice key={s} name="sex" on={sex === s} pick={pick(setSex, s)} title={s === "male" ? "Male" : "Female"} />)}</div>
                <p className="text-sm">The calorie formula has a version for each.</p>
              </fieldset>
            </>
          )}
          {step === 1 && (
            <>
              {heading("Your height and weight")}
              <div role="group" aria-label="Units" className="well flex rounded-full p-1">
                {(["kg", "lb"] as const).map((u) => <button key={u} type="button" aria-pressed={unit === u} onClick={() => swap(u)} className={`btn-text !min-h-11 flex-1 !rounded-full ${unit === u ? "pill !text-ink" : ""}`}>{u === "kg" ? "cm and kg" : "ft and lb"}</button>)}
              </div>
              {unit === "kg" ? number("Height (cm)", cm, setCm) : <div className="grid grid-cols-2 gap-3">{number("Height (ft)", ft, setFt, { inputMode: "numeric", maxLength: 1 })}{number("and inches", inch, setInch, { maxLength: 4 })}</div>}
              {number(`Weight (${unit})`, body, setBody)}
            </>
          )}
          {step === 2 && <>{heading("How active are you?", "Think of a usual week.")}<fieldset className="flex flex-col gap-3"><legend className="sr-only">Activity</legend>{activities.map((a) => <Choice key={a.id} name="activity" on={activity === a.id} pick={pick(setActivity, a.id)} title={a.name} detail={activityDetail[a.id]} />)}</fieldset></>}
          {step === 3 && <>{heading("What's your goal?")}<fieldset className="flex flex-col gap-3"><legend className="sr-only">Goal</legend>{goals.map((g) => <Choice key={g.id} name="goal" on={goal === g.id} pick={pick(setGoal, g.id)} title={g.name} detail={g.detail} />)}</fieldset></>}
          {step === 4 && (
            <>
              {heading(coach ? `Share this with ${coach}?` : "Share this with your coach?", `Your age, sex, height, weight, activity and goal help ${coach ?? "a coach"} plan your training.${coach ? "" : " This counts once you join one."}`)}
              <fieldset className="flex flex-col gap-3"><legend className="sr-only">Share with your coach</legend>
                <Choice name="share" on={share === true} pick={pick(setShare, true)} title="Yes, share it" /><Choice name="share" on={share === false} pick={pick(setShare, false)} title="No, keep it private" />
              </fieldset>
              <p className="text-sm">You can change this at any time under Coach.{replaces && years >= ADULT && " Saving replaces the daily targets you have now."}</p>
            </>
          )}
          </fieldset>
          <div className="mt-auto flex flex-col gap-3 pt-2">
            {error && <p role="alert" className="text-danger">{error}</p>}
            <div className="flex gap-3">
              {step > 0 && <button type="button" className="btn-quiet !min-h-14" disabled={busy} onClick={() => { moved.current = true; setError(""); setStep(step - 1); }}>Back</button>}
              <button className="btn-primary !min-h-14 flex-1 text-lg" disabled={busy || !ready}>{step < STEPS - 1 ? "Next" : busy ? "One moment…" : old ? "Save" : "See my plan"}</button>
            </div>
          </div>
        </form>
      )}
    </main>
  );
}

function Plan({ saved, goal, unit, heading, changed }: { saved: Extract<Saved, { ok: true }>; goal: Details["goal"]; unit: Unit; heading: (text: string, more?: string) => React.ReactNode; changed: boolean }) {
  const { targets: t, estimate: e, kept } = saved, rate = e ? weeklyChange(e) : 0, off = e ? e.kcal - e.steady : 0;
  const perWeek = unit === "kg" ? `${Math.abs(rate).toFixed(1)} kg` : `${(Math.abs(rate) * 2.20462).toFixed(1)} lb`;
  return (
    <div className="flex flex-1 flex-col gap-6">
      {!t ? heading("You're all set", "Calorie targets here are only worked out for adults. While you're growing, ask a parent, doctor or your coach about food.") : (
        <>
          {heading(kept ? `${kept} set your targets` : "Your nutrition plan", kept ? "Your answers are saved. These targets stay as they are." : undefined)}
          <section aria-label="Daily targets" className="stage flex flex-col gap-5 p-edge text-center">
            <p><strong className="figure text-7xl">{whole(t.kcal)}</strong><span className="mt-1 block text-muted">kcal a day</span></p>
            <dl className="grid grid-cols-3 divide-x divide-line">{(["protein", "carbs", "fat"] as const).map((m) => <div key={m}><dd className="figure text-3xl">{whole(t[m])} g</dd><dt className="mt-1 text-sm capitalize text-muted">{m}</dt></div>)}</dl>
          </section>
          {!kept && e && <p>{e.held ? "Your weight is already low for your height, so this keeps it steady instead of cutting."
            : goal === "keep" ? "This is about what you burn in a day, so your weight should stay steady."
            : `You burn about ${whole(e.steady)} kcal a day. Eating ${whole(Math.abs(off))} ${off < 0 ? "less" : "more"} should ${off < 0 ? "take off" : "add"} about ${perWeek} a week.`}</p>}
          <section aria-label="By meal" className="panel flex flex-col gap-3 p-edge"><h2>Spread over your day</h2><MealSplit targets={t} /><p className="text-sm text-muted">A starting point. What counts is the day&apos;s total.</p></section>
        </>
      )}
      <div className="mt-auto flex flex-col gap-3 pt-2">
        <Link href={changed ? "/settings" : "/today"} className="btn-primary !min-h-14 text-lg">{changed ? "Done" : "Go to my workouts"}</Link>
        {t && <Link href="/food" className="btn-quiet">Open my food log</Link>}
        <p className="text-sm">{t && "An estimate, not medical advice. "}If you&apos;re pregnant, have a health condition, or have had an eating disorder, plan your food with a doctor or dietitian.</p>
      </div>
    </div>
  );
}
