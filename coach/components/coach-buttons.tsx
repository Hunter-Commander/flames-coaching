"use client";
import { useEffect, useRef, useState } from "react";
import { MacroInputs, macroText, noMacros, readMacros } from "@/components/food-fields";
import { Icon } from "@/components/icon";
import { ConfirmSheet } from "@/components/submit";
import type { Result } from "@/lib/coaching";
import { whole, type Macros } from "@/lib/food";
import { useRun } from "@/lib/use-run";
import { markSeen, removeClient, resetCode, setClientTargets, stopCoaching, takeBackRoutine } from "~/lib/actions";

function Confirm({ label, title, text, action, job, icon }: { label: string; title: string; text: string; action: string; job: () => Promise<Result>; icon?: boolean }) {
  const { busy, run, error } = useRun();
  const sheet = useRef<HTMLDialogElement>(null);
  return (
    <>
      {icon ? <button className="-mr-3 grid size-11 shrink-0 place-items-center rounded-full text-muted hover:text-danger" aria-label={label} onClick={() => sheet.current?.showModal()}><Icon name="trash" className="size-5" /></button>
        : <button className="btn-text self-center !text-danger" onClick={() => sheet.current?.showModal()}>{label}</button>}
      <ConfirmSheet ref={sheet} title={title} text={text} button={<>{error}<button className="btn-danger w-full" disabled={busy} onClick={() => run(job, () => sheet.current?.close())}>{action}</button></>} />
    </>
  );
}
export const RemoveClient = ({ id, name }: { id: string; name: string }) =>
  <Confirm label="Remove client" title={`Remove ${name}?`} text={`You stop seeing ${name}'s training. They keep the routines you sent.`} action="Remove client" job={() => removeClient(id)} />;
export const TakeBack = ({ id, name, client }: { id: string; name: string; client: string }) =>
  <Confirm icon label={`Take back ${name}`} title={`Take back ${name}?`} text={`It disappears from ${client}'s routines. Workouts they already did stay.`} action="Take back" job={() => takeBackRoutine(id)} />;
export function StopCoaching() {
  const { busy, run, error } = useRun();
  return <div className="text-center"><button className="btn-text" disabled={busy} onClick={() => run(stopCoaching)}>Stop coaching</button>{error}</div>;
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
      <button className="btn-quiet" disabled={busy}>Save targets</button>
      <p className="text-sm text-muted">{client.name} sees these right away and can change them.</p>
    </form>
  );
}

/** The link opens Flames Coaching, where clients join. */
export function InviteLink({ url }: { url: string }) {
  const { busy, run, error } = useRun();
  const [note, setNote] = useState("");
  const [canShare, setCanShare] = useState(false);
  const sheet = useRef<HTMLDialogElement>(null), field = useRef<HTMLInputElement>(null);
  useEffect(() => setCanShare(!!navigator.share), []);
  async function copy() {
    try { await navigator.clipboard.writeText(url); setNote("Link copied."); }
    catch { field.current?.select(); setNote("Your browser blocked copying. The link is selected, so you can copy it yourself."); }
  }
  return (
    <div className="flex flex-col gap-3">
      <input ref={field} readOnly className="field" aria-label="Your invite link" value={url} onFocus={(e) => e.target.select()} />
      <div className="flex gap-pair">
        {canShare && <button className="btn-primary flex-1" onClick={() => { navigator.share({ url }).catch((e) => { if (e?.name !== "AbortError") copy(); }); }}><Icon name="share" className="size-5" />Share link</button>}
        <button className={`${canShare ? "btn-quiet" : "btn-primary"} flex-1`} onClick={copy}>Copy link</button>
      </div>
      <p role="status" className="text-sm text-muted">{note || "Whoever opens it and joins becomes your client. They see your name, but not your training."}</p>
      <button className="btn-text -ml-2 self-start !min-h-11 !px-2" onClick={() => sheet.current?.showModal()}>Get a new link</button>
      <ConfirmSheet ref={sheet} title="Get a new link?" text="The old link stops working. Clients you already have stay."
        button={<>{error}<button className="btn-primary w-full" disabled={busy} onClick={() => run(resetCode, () => { sheet.current?.close(); setNote("You have a new link."); })}>Get a new link</button></>} />
    </div>
  );
}

export function MarkSeen() {
  useEffect(() => { markSeen().catch(() => {}); }, []);
  return null;
}
