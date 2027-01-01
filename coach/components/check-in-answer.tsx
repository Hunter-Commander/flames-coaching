"use client";
import { useState } from "react";
import { whole } from "@/lib/food";
import { useRun } from "@/lib/use-run";
import { answerCheckIn } from "~/lib/actions";

/** `change` is there while a suggested change waits for a decision. */
export function CheckInAnswer({ id, name, change, reply }: { id: string; name: string; change: { from: number; to: number } | null; reply: string | null }) {
  const { busy, run, error } = useRun();
  const [text, setText] = useState(""), [done, setDone] = useState("");
  const answer = (decision: "took" | "kept" | null, said: string) => { setDone(""); run(() => answerCheckIn({ id, decision, reply: text }), () => { setText(""); setDone(said); }); };
  return (
    <div className="flex flex-col gap-pair">
      {reply && <p className="whitespace-pre-line break-words rounded-xl bg-raised px-4 py-3"><span className="block text-sm text-muted">You answered</span>{reply}</p>}
      <label className="flex flex-col gap-1.5"><span className="font-semibold">{reply ? "Change your message" : `Message to ${name}`}{change && <span className="font-normal text-muted"> (optional)</span>}</span>
        <textarea className="field min-h-20 py-3" maxLength={500} value={text} onChange={(e) => setText(e.target.value)} /></label>
      {error}
      {done && <p role="status" className="rounded-xl bg-done-bg px-4 py-2.5">{done}</p>}
      {change ? (
        <>
          <button className="btn-primary" disabled={busy} onClick={() => answer("took", `${name} now has ${whole(change.to)} kcal a day.`)}>Change to {whole(change.to)} kcal</button>
          <button className="btn-quiet" disabled={busy} onClick={() => answer("kept", `${name} stays on ${whole(change.from)} kcal.`)}>Keep {whole(change.from)} kcal</button>
          <p className="text-sm text-muted">Either one sends your message too. For other numbers, use Daily targets below.</p>
        </>
      ) : <button className="btn-quiet" disabled={busy || !text.trim()} onClick={() => answer(null, "Message sent.")}>Send message</button>}
    </div>
  );
}
