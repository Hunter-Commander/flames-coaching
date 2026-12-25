"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { joinCoach, leaveCoach, markSeen, removeClient, resetCode, sendRoutine, setClientTargets, setHidden, setShare, stopCoaching, takeBackRoutine } from "@/lib/coach-actions";
import { codeFrom, type Result } from "@/lib/coaching";
import { whole, type Macros } from "@/lib/food";
import { MacroInputs, macroText, noMacros, readMacros } from "./food-fields";
import { Icon } from "./icon";
import { ConfirmSheet } from "./submit";

const offline = { ok: false as const, error: "Couldn't save. Check your connection and try again." };
function useRun() {
  const [busy, begin] = useTransition();
  const [error, setError] = useState("");
  const run = (job: () => Promise<Result>, after?: () => void) => begin(async () => {
    const r = await job().catch(() => offline);
    setError(r.ok ? "" : r.error);
    if (r.ok) after?.();
  });
  return { busy, run, error: error && <p role="alert" className="text-danger">{error}</p> };
}

export function JoinButton({ code, name }: { code: string; name: string }) {
  const { busy, run, error } = useRun();
  return <div className="flex flex-col gap-3"><button className="btn-light !min-h-14 text-lg" disabled={busy} onClick={() => run(() => joinCoach(code))}>Train with {name}</button>{error}</div>;
}

/** For people who got a link in a message but have the app open. */
export function PasteLink() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [bad, setBad] = useState(false);
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); const code = codeFrom(text); if (code) router.push(`/join/${code}`); else setBad(true); }}>
      <div className="flex gap-2">
        <input className="field min-w-0 flex-1" aria-label="Your coach's link" placeholder="Paste their link" autoComplete="off" autoCapitalize="none" value={text} onChange={(e) => { setText(e.target.value); setBad(false); }} />
        <button className="btn-light" disabled={!text.trim()}>Open</button>
      </div>
      {bad && <p role="alert" className="text-danger">That doesn&apos;t look like an invite link. Copy the whole link from their message.</p>}
    </form>
  );
}

function Confirm({ label, title, text, action, job, icon }: { label: string; title: string; text: string; action: string; job: () => Promise<Result>; icon?: boolean }) {
  const { busy, run, error } = useRun();
  const sheet = useRef<HTMLDialogElement>(null);
  return (
    <>
      {icon ? <button className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:text-danger" aria-label={label} onClick={() => sheet.current?.showModal()}><Icon name="trash" className="size-5" /></button>
        : <button className="btn-text self-center !text-danger" onClick={() => sheet.current?.showModal()}>{label}</button>}
      <ConfirmSheet ref={sheet} title={title} text={text} button={<>{error}<button className="btn-primary w-full" disabled={busy} onClick={() => run(job, () => sheet.current?.close())}>{action}</button></>} />
    </>
  );
}
export const LeaveCoach = ({ name }: { name: string }) =>
  <Confirm label="Leave this coach" title={`Leave ${name}?`} text={`${name} stops seeing your training right away. You keep the routines and comments.`} action="Leave coach" job={leaveCoach} />;
export const RemoveClient = ({ id, name }: { id: string; name: string }) =>
  <Confirm label="Remove client" title={`Remove ${name}?`} text={`You stop seeing ${name}'s training. They keep the routines you sent.`} action="Remove client" job={() => removeClient(id)} />;
export const TakeBack = ({ id, name, client }: { id: string; name: string; client: string }) =>
  <Confirm icon label={`Take back ${name}`} title={`Take back ${name}?`} text={`It disappears from ${client}'s routines. Workouts they already did stay.`} action="Take back" job={() => takeBackRoutine(id)} />;
export function StopCoaching() {
  const { busy, run, error } = useRun();
  return <div className="text-center"><button className="btn-text" disabled={busy} onClick={() => run(stopCoaching)}>Stop coaching</button>{error}</div>;
}

export function SendRoutine({ client, routines, sent }: { client: { id: string; name: string }; routines: { id: string; name: string; detail: string }[]; sent: Record<string, string | null> }) {
  const { busy, run, error } = useRun();
  const [pick, setPick] = useState("");
  const [note, setNote] = useState("");
  const [done, setDone] = useState("");
  const again = pick in sent;
  if (!routines.length) return <p className="text-muted">You send routines from your own list. <Link className="link" href="/plans/new">Make a routine</Link> or <Link className="link" href="/programs#routines">add a ready-made one</Link>, then come back.</p>;
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => {
      e.preventDefault();
      const name = routines.find((r) => r.id === pick)?.name;
      setDone("");
      run(() => sendRoutine(client.id, pick, note), () => { setDone(`${again ? "Updated" : "Sent"} ${name}.`); setPick(""); setNote(""); });
    }}>
      <label className="flex flex-col gap-1.5">Routine
        <select className="field" required value={pick} onChange={(e) => { setPick(e.target.value); setNote(sent[e.target.value] ?? ""); setDone(""); }}>
          <option value="">Choose one of your routines</option>
          {routines.map((r) => <option key={r.id} value={r.id}>{r.name}, {r.detail}{r.id in sent ? " (sent)" : ""}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1.5">Note (optional)
        <textarea className="field min-h-24 py-3" maxLength={500} placeholder="Leave two reps in the tank on every set" value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      {again && <p className="text-sm text-muted">{client.name} already has this one. Sending it again replaces their copy, including any changes they made.</p>}
      {error}
      {done && <p role="status" className="rounded-xl bg-done-bg px-4 py-2.5">{done}</p>}
      <button className="btn-light" disabled={busy || !pick}>{again ? "Update routine" : "Send routine"}</button>
    </form>
  );
}

export function ClientTargets({ client, current }: { client: { id: string; name: string }; current: Macros | null }) {
  const { busy, run, error } = useRun();
  const [value, setValue] = useState(current ? macroText(current) : noMacros);
  const [done, setDone] = useState(false);
  const m = readMacros(value), sum = m.protein * 4 + m.carbs * 4 + m.fat * 9;
  return (
    <form className="mt-4 flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); setDone(false); run(() => setClientTargets(client.id, m), () => setDone(true)); }}>
      <MacroInputs value={value} onChange={(v) => { setValue(v); setDone(false); }} />
      {m.kcal > 0 && sum > 0 && Math.abs(sum - m.kcal) > m.kcal * 0.08 && <p className="text-muted">These macros add up to {whole(sum)} kcal, not {whole(m.kcal)}.</p>}
      {m.kcal >= 800 && m.kcal < 1200 && <p className="rounded-xl bg-raised px-4 py-3">Under 1,200 kcal a day is very low for most adults. {client.name} should check it with a doctor or dietitian first.</p>}
      {error}
      {done && <p role="status" className="rounded-xl bg-done-bg px-4 py-2.5">{client.name}&apos;s targets are updated.</p>}
      <button className="btn-light" disabled={busy}>Save targets</button>
      <p className="text-sm text-muted">{client.name} sees these right away and can change them.</p>
    </form>
  );
}

export function InviteLink({ code }: { code: string }) {
  const { busy, run, error } = useRun();
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [canShare, setCanShare] = useState(false);
  const sheet = useRef<HTMLDialogElement>(null), field = useRef<HTMLInputElement>(null);
  useEffect(() => { setUrl(`${window.location.origin}/join/${code}`); setCanShare(!!navigator.share); }, [code]);
  async function copy() {
    try { await navigator.clipboard.writeText(url); setNote("Link copied."); }
    catch { field.current?.select(); setNote("Your browser blocked copying. The link is selected, so you can copy it yourself."); }
  }
  return (
    <div className="flex flex-col gap-3">
      <input ref={field} readOnly className="field" aria-label="Your invite link" value={url} onFocus={(e) => e.target.select()} />
      <div className="flex gap-2">
        {canShare && <button className="btn-light flex-1" onClick={() => { navigator.share({ url }).catch((e) => { if (e?.name !== "AbortError") copy(); }); }}><Icon name="share" className="size-5" />Share link</button>}
        <button className={`${canShare ? "btn-quiet" : "btn-light"} flex-1`} onClick={copy}>Copy link</button>
      </div>
      <p role="status" className="text-sm text-muted">{note || "Whoever opens it and joins becomes your client. They see your name, but not your training."}</p>
      <button className="btn-text -ml-2 self-start !min-h-11 !px-2" onClick={() => sheet.current?.showModal()}>Get a new link</button>
      <ConfirmSheet ref={sheet} title="Get a new link?" text="The old link stops working. Clients you already have stay."
        button={<>{error}<button className="btn-primary w-full" disabled={busy} onClick={() => run(resetCode, () => { sheet.current?.close(); setNote("You have a new link."); })}>Get a new link</button></>} />
    </div>
  );
}

function Switch({ on, label, detail, job }: { on: boolean; label: string; detail: string; job: (on: boolean) => Promise<Result> }) {
  const { busy, run, error } = useRun();
  return (
    <div>
      <button role="switch" aria-checked={on} disabled={busy} onClick={() => run(() => job(!on))} className="flex w-full items-center justify-between gap-4 text-left disabled:opacity-60">
        <span><span className="block font-semibold">{label}</span><span className="block text-sm text-muted">{detail}</span></span>
        <span aria-hidden className={`flex h-8 w-13 shrink-0 items-center rounded-full p-1 transition ${on ? "justify-end bg-accent" : "bg-raised"}`}><span className="size-6 rounded-full bg-white" /></span>
      </button>
      {error}
    </div>
  );
}
export const FoodSwitch = ({ on }: { on: boolean }) =>
  <Switch on={on} job={(next) => setShare("food", next)} label="Food" detail={on ? "Your coach sees your daily calories and protein, and can set your targets." : "Your coach can't see what you eat or set your targets."} />;
export const WeightSwitch = ({ on }: { on: boolean }) =>
  <Switch on={on} job={(next) => setShare("weight", next)} label="Body weight" detail={on ? "Your coach sees your body weight chart." : "Your coach can't see your body weight."} />;
export const WorkoutSwitch = ({ id, on }: { id: string; on: boolean }) =>
  <Switch on={on} job={(next) => setHidden(id, !next)} label="Show to my coach" detail={on ? "Your coach can see this workout." : "Only you can see this workout."} />;

export function MarkSeen({ list }: { list: "coach" | "clients" }) {
  useEffect(() => { markSeen(list).catch(() => {}); }, [list]);
  return null;
}
