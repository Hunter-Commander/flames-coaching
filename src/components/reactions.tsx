"use client";
import { useState, useTransition } from "react";
import { addComment, copyWorkout, deleteComment, setLike } from "@/lib/friend-actions";
import type { Person } from "@/lib/friends";
import { Avatar } from "./avatar";
import { Icon } from "./icon";

const offline = { ok: false as const, error: "Couldn't save. Check your connection and try again." };

export function LikeButton({ id, name, liked, likes }: { id: string; name: string; liked: boolean; likes: number }) {
  // Shows the tap at once and goes back if it couldn't be saved.
  const [on, setOn] = useState(liked);
  const [error, setError] = useState("");
  const [busy, begin] = useTransition();
  const n = likes - Number(liked) + Number(on);
  return (
    <>
      <button aria-pressed={on} aria-label={`Like ${name}`} aria-busy={busy} className={`flex min-h-11 items-center gap-2 rounded-full px-3 font-medium transition hover:bg-raised active:scale-95 ${on ? "text-ink" : "text-muted"}`}
        onClick={() => {
          if (busy) return;
          const next = !on;
          setOn(next);
          begin(async () => { const r = await setLike(id, next).catch(() => offline); setError(r.ok ? "" : r.error); if (!r.ok) setOn(!next); });
        }}><Icon name="heart" className="size-5.5" filled={on} /><span className="tabular-nums">{n || "Like"}</span></button>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </>
  );
}

export type CommentView = { id: string; person: Person; text: string; when: string; canDelete: boolean };
export function Comments({ id, comments, hint }: { id: string; comments: CommentView[]; hint: string }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, begin] = useTransition();
  return (
    <div className="flex flex-col gap-4">
      {comments.length > 0 && (
        <ul className="flex flex-col gap-4">
          {comments.map((c) => (
            <li key={c.id} className="flex gap-3">
              <Avatar name={c.person.name} className="size-9 text-sm" />
              <div className="min-w-0 flex-1"><p className="text-sm"><span className="font-semibold">{c.person.name}</span> <span className="text-muted">{c.when}</span></p><p className="whitespace-pre-line break-words">{c.text}</p></div>
              {c.canDelete && <button className="-mt-1 grid size-11 shrink-0 place-items-center rounded-full text-muted hover:text-danger" disabled={busy} aria-label={`Delete comment by ${c.person.name}: ${c.text.slice(0, 40)}`}
                onClick={() => begin(async () => { const r = await deleteComment(c.id).catch(() => offline); setError(r.ok ? "" : r.error); })}><Icon name="trash" className="size-5" /></button>}
            </li>
          ))}
        </ul>
      )}
      <form className="flex gap-2" onSubmit={(e) => {
        e.preventDefault();
        begin(async () => { const r = await addComment(id, text).catch(() => offline); setError(r.ok ? "" : r.error); if (r.ok) setText(""); });
      }}>
        <input className="field min-w-0 flex-1" aria-label="Write a comment" placeholder="Write a comment" maxLength={500} autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn-light" disabled={busy || !text.trim()}>Post</button>
      </form>
      {error && <p role="alert" className="text-danger">{error}</p>}
      <p className="text-sm text-muted">{hint}</p>
    </div>
  );
}

export function CopyWorkout({ id }: { id: string }) {
  const [error, setError] = useState("");
  const [busy, begin] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <button className="btn-light w-full" disabled={busy} onClick={() => begin(async () => { const r = await copyWorkout(id); if (r && !r.ok) setError(r.error); })}><Icon name="plus" className="size-5" />Save as my routine</button>
      {error && <p role="alert" className="text-danger">{error}</p>}
    </div>
  );
}
