"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { acceptFriend, markSeen, removeFriend, requestFriend, resetCode, setHidden, setSharing } from "@/lib/friend-actions";
import type { Person, Result } from "@/lib/friends";
import { Avatar } from "./avatar";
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

export function RequestRow({ person }: { person: Person }) {
  const { busy, run, error } = useRun();
  return (
    <li className="flex flex-col gap-3 p-4">
      <div className="flex items-center gap-3"><Avatar name={person.name} /><p className="min-w-0 flex-1 break-words"><span className="font-semibold">{person.name}</span> wants to be friends</p></div>
      <div className="grid grid-cols-2 gap-2">
        <button className="btn-light !min-h-11" disabled={busy} aria-label={`Accept ${person.name}`} onClick={() => run(() => acceptFriend(person.id))}>Accept</button>
        <button className="btn-quiet !min-h-11" disabled={busy} aria-label={`Decline ${person.name}`} onClick={() => run(() => removeFriend(person.id))}>Decline</button>
      </div>
      {error}
    </li>
  );
}

export function AddFriend({ code, label }: { code: string; label: string }) {
  const { busy, run, error } = useRun();
  return <div className="flex flex-col gap-3"><button className="btn-light !min-h-14 text-lg" disabled={busy} onClick={() => run(() => requestFriend(code))}>{label}</button>{error}</div>;
}

export function RemoveButton({ person, sent }: { person: Person; sent?: boolean }) {
  const { busy, run, error } = useRun();
  const sheet = useRef<HTMLDialogElement>(null);
  const remove = () => run(() => removeFriend(person.id), () => sheet.current?.close());
  if (sent) return <><button className="btn-text !min-h-11 !px-3" disabled={busy} aria-label={`Withdraw request to ${person.name}`} onClick={remove}>Withdraw</button>{error}</>;
  return (
    <>
      <button className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:text-danger" aria-label={`Remove ${person.name}`} onClick={() => sheet.current?.showModal()}><Icon name="trash" className="size-5" /></button>
      <ConfirmSheet ref={sheet} title={`Remove ${person.name}?`} text="You'll stop seeing each other's workouts, and the likes and comments you left each other are deleted. They won't get a message about it."
        button={<>{error}<button className="btn-primary w-full" disabled={busy} onClick={remove}>Remove friend</button></>} />
    </>
  );
}

export function InviteLink({ code }: { code: string }) {
  const { busy, run, error } = useRun();
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [canShare, setCanShare] = useState(false);
  const sheet = useRef<HTMLDialogElement>(null), field = useRef<HTMLInputElement>(null);
  useEffect(() => { setUrl(`${window.location.origin}/add/${code}`); setCanShare(!!navigator.share); }, [code]);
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
      <p role="status" className="text-sm text-muted">{note || "Anyone with the link can see your name and ask to be friends. You approve each person."}</p>
      <button className="btn-text -ml-2 self-start !min-h-11 !px-2" onClick={() => sheet.current?.showModal()}>Get a new link</button>
      <ConfirmSheet ref={sheet} title="Get a new link?" text="The old link stops working. Friends you already have stay."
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
export const SharingSwitch = ({ on }: { on: boolean }) =>
  <Switch on={on} job={setSharing} label="Share my workouts" detail={on ? "Friends see every finished workout, except ones you hide." : "Friends can't see any of your workouts."} />;
export const WorkoutSwitch = ({ id, on }: { id: string; on: boolean }) =>
  <Switch on={on} job={(next) => setHidden(id, !next)} label="Show to friends" detail={on ? "Friends can see this workout." : "Only you can see this workout."} />;

export function MarkSeen() {
  useEffect(() => { markSeen().catch(() => {}); }, []);
  return null;
}
