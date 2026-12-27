"use client";
import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { useReady } from "@/lib/use-ready";
import { GoogleButton, googleProblem } from "./google";

/** `home` is where people land. `welcome` runs once for a new account; if it fails, `home` has to cope. */
export function AuthForm({ mode, next, home = "/today", welcome, google, reset, problem }: { mode: "in" | "up"; google: boolean; reset?: boolean; problem?: string; next?: string; home?: string; welcome?: () => Promise<void> }) {
  const [error, setError] = useState(() => googleProblem(problem));
  const [busy, setBusy] = useState(false);
  const ready = useReady();
  const up = mode === "up";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email")), password = String(f.get("password")), name = String(f.get("name") ?? "").trim();
    setBusy(true);
    setError("");
    try {
      const { error } = up
        ? await authClient.signUp.email({ email, password, name })
        : await authClient.signIn.email({ email, password });
      // A full load, so nothing cached from a previous account can show.
      if (!error && up) await welcome?.().catch(() => {});
      if (!error) return window.location.assign(next ?? home);
      setError(error.status === 429
        ? "Too many attempts. Wait a minute, then try again."
        : error.message ?? "That didn't work. Try again.");
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    }
    setBusy(false);
  }

  const query = next ? `?next=${encodeURIComponent(next)}` : "";
  // "post" keeps the password out of the address if the browser ever submits this itself.
  return (
    <form method="post" onSubmit={submit} className="flex flex-col gap-4">
      {google && (
        <>
          <GoogleButton to={next ?? home} back={`/sign-in${query}`} onError={setError} className="!min-h-14 w-full text-lg" />
          <p className="flex items-center gap-4 before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or use your email</p>
        </>
      )}
      {up && (
        <label className="flex flex-col gap-1.5">Name
          <input className="field" name="name" autoComplete="name" required maxLength={80} />
        </label>
      )}
      <label className="flex flex-col gap-1.5">Email
        <input className="field" name="email" type="email" autoComplete="email" required />
      </label>
      <label className="flex flex-col gap-1.5">Password
        <input className="field" name="password" type="password" required minLength={up ? 8 : undefined} maxLength={128}
          autoComplete={up ? "new-password" : "current-password"} aria-describedby={up ? "pw" : undefined} />
        {up && <span id="pw" className="text-sm text-muted">At least 8 characters.</span>}
      </label>
      {reset && <Link className="link -my-2.5 self-start py-2.5" href="/forgot-password">Forgot password?</Link>}
      {error && <p role="alert" className="text-danger">{error}</p>}
      <button className="btn-primary !min-h-14 text-lg" disabled={busy || !ready}>{busy ? "One moment…" : up ? "Create account" : "Sign in"}</button>
      {up && <p className="text-sm text-muted">By creating an account you agree to the <Link className="link" href="/terms">terms</Link>. The <Link className="link" href="/privacy">privacy page</Link> says what we keep and who sees it.</p>}
      <p className="text-muted">
        {up ? "Already have an account? " : "New here? "}
        <Link className="link" href={`${up ? "/sign-in" : "/sign-up"}${query}`}>{up ? "Sign in" : "Create an account"}</Link>
      </p>
    </form>
  );
}
