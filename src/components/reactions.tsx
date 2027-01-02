"use client";
import { useState, useTransition } from "react";
import { addComment, deleteComment } from "@/lib/coach-actions";
import type { Person } from "@/lib/coaching";
import { Avatar } from "./avatar";
import { Icon } from "./icon";

const offline = { ok: false as const, error: "Couldn't save. Check your connection and try again." };

export type CommentView = { id: string; person: Person; text: string; when: string; canDelete: boolean };
export function Comments({ id, comments, hint, canPost, post = addComment }: { id: string; comments: CommentView[]; hint: string; canPost: boolean; post?: typeof addComment }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, begin] = useTransition();
  return (
    <div className="flex flex-col gap-4">
      {comments.length > 0 && (
        <ul className="flex flex-col gap-4">
          {comments.map((c) => (
            <li key={c.id} className="flex gap-3">
              <Avatar name={c.person.name} image={c.person.image} className="size-9 bg-raised text-sm" />
              <div className="min-w-0 flex-1"><p className="text-sm"><span className="font-semibold">{c.person.name}</span> <span className="text-muted">{c.when}</span></p><p className="whitespace-pre-line break-words">{c.text}</p></div>
              {c.canDelete && <button className="-mr-3 -mt-1 grid size-11 shrink-0 place-items-center rounded-full text-muted hover:text-danger" disabled={busy} aria-label={`Delete comment by ${c.person.name}: ${c.text.slice(0, 40)}`}
                onClick={() => begin(async () => { const r = await deleteComment(c.id).catch(() => offline); setError(r.ok ? "" : r.error); })}><Icon name="trash" className="size-5" /></button>}
            </li>
          ))}
        </ul>
      )}
      {canPost && <form className="flex gap-2" onSubmit={(e) => {
        e.preventDefault();
        begin(async () => { const r = await post(id, text).catch(() => offline); setError(r.ok ? "" : r.error); if (r.ok) setText(""); });
      }}>
        <input className="field min-w-0 flex-1" aria-label="Write a comment" placeholder="Write a comment" maxLength={500} autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn-primary" disabled={busy || !text.trim()}>Post</button>
      </form>}
      {error && <p role="alert" className="text-danger">{error}</p>}
      <p className="text-sm text-muted">{hint}</p>
    </div>
  );
}
