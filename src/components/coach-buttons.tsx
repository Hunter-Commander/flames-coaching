"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { joinCoach, leaveCoach, markSeen, setHidden, setShare } from "@/lib/coach-actions";
import { codeFrom, type Result } from "@/lib/coaching";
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
  return <div className="flex flex-col gap-3"><button className="btn-primary !min-h-14 text-lg" disabled={busy} onClick={() => run(() => joinCoach(code))}>Train with {name}</button>{error}</div>;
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
        <button className="btn-primary" disabled={!text.trim()}>Open</button>
      </div>
      {bad && <p role="alert" className="text-danger">That doesn&apos;t look like an invite link. Copy the whole link from their message.</p>}
    </form>
  );
}

export function LeaveCoach({ name }: { name: string }) {
  const { busy, run, error } = useRun();
  const sheet = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button className="btn-text self-center !text-danger" onClick={() => sheet.current?.showModal()}>Leave this coach</button>
      <ConfirmSheet ref={sheet} title={`Leave ${name}?`} text={`${name} stops seeing your training right away. You keep the routines and comments, but the planned days end.`}
        button={<>{error}<button className="btn-danger w-full" disabled={busy} onClick={() => run(leaveCoach, () => sheet.current?.close())}>Leave coach</button></>} />
    </>
  );
}

function Switch({ on, label, detail, job }: { on: boolean; label: string; detail: string; job: (on: boolean) => Promise<Result> }) {
  const { busy, run, error } = useRun();
  return (
    <div>
      <button role="switch" aria-checked={on} disabled={busy} onClick={() => run(() => job(!on))} className="flex w-full items-center justify-between gap-4 text-left disabled:opacity-60">
        <span><span className="block font-semibold">{label}</span><span className="block text-sm text-muted">{detail}</span></span>
        <span aria-hidden className={`flex h-8 w-13 shrink-0 items-center rounded-full p-1 transition ${on ? "justify-end bg-accent" : "bg-raised"}`}><span className={`size-6 rounded-full ${on ? "bg-bg" : "bg-ink"}`} /></span>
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

export function MarkSeen() {
  useEffect(() => { markSeen().catch(() => {}); }, []);
  return null;
}
