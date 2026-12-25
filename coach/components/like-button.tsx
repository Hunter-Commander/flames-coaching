"use client";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icon";
import { setLike } from "~/lib/actions";

const offline = { ok: false as const, error: "Couldn't save. Check your connection and try again." };

export function LikeButton({ id, name, liked }: { id: string; name: string; liked: boolean }) {
  // Shows the tap at once and goes back if it couldn't be saved.
  const [on, setOn] = useState(liked);
  const [error, setError] = useState("");
  const [busy, begin] = useTransition();
  return (
    <>
      <button aria-pressed={on} aria-label={`Like ${name}`} aria-busy={busy} className={`flex min-h-11 items-center gap-2 rounded-full px-3 font-medium transition hover:bg-raised active:scale-95 ${on ? "text-ink" : "text-muted"}`}
        onClick={() => {
          if (busy) return;
          const next = !on;
          setOn(next);
          begin(async () => { const r = await setLike(id, next).catch(() => offline); setError(r.ok ? "" : r.error); if (!r.ok) setOn(!next); });
        }}><Icon name="heart" className="size-5.5" filled={on} />{on ? "Liked" : "Like"}</button>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </>
  );
}
