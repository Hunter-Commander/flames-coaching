"use client";
import { useState, useTransition } from "react";
import type { Result } from "./coaching";

const offline = { ok: false as const, error: "Couldn't save. Check your connection and try again." };
/** Runs a server action, with its busy state and error message. */
export function useRun() {
  const [busy, begin] = useTransition();
  const [error, setError] = useState("");
  const run = (job: () => Promise<Result>, after?: () => void) => begin(async () => {
    const r = await job().catch(() => offline);
    setError(r.ok ? "" : r.error);
    if (r.ok) after?.();
  });
  return { busy, run, error: error && <p role="alert" className="text-danger">{error}</p> };
}
