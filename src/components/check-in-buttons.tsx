"use client";
import { useRef } from "react";
import { decideAdvice, deleteCheckIn } from "@/lib/check-in-actions";
import { whole } from "@/lib/food";
import { useRun } from "@/lib/use-run";
import { ConfirmSheet } from "./submit";

export function DecideAdvice({ id, from, to }: { id: string; from: number; to: number }) {
  const { busy, run, error } = useRun();
  return (
    <div className="flex flex-col gap-pair">
      <button className="btn-primary" disabled={busy} onClick={() => run(() => decideAdvice(id, true))}>Change to {whole(to)} kcal</button>
      <button className="btn-quiet" disabled={busy} onClick={() => run(() => decideAdvice(id, false))}>Keep {whole(from)} kcal</button>
      {error}
    </div>
  );
}

export function DeleteCheckIn({ id, day }: { id: string; day: string }) {
  const { busy, run, error } = useRun(), sheet = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button className="btn-text -ml-3 self-start !text-danger" onClick={() => sheet.current?.showModal()}>Delete this check-in</button>
      <ConfirmSheet ref={sheet} title={`Delete the check-in from ${day}?`} text="Your answers, note and picture are removed for you and your coach. The weight stays in your body weight log."
        button={<>{error}<button className="btn-danger w-full" disabled={busy} onClick={() => run(() => deleteCheckIn(id), () => sheet.current?.close())}>Delete check-in</button></>} />
    </>
  );
}
