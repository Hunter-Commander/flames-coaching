"use client";
import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { useReady } from "@/lib/use-ready";

const offline = "Couldn't reach the server. Check your connection and try again.";
const problem = (e: { status?: number; code?: string; message?: string }) => e.status === 429 ? "Too many attempts. Wait a minute, then try again."
  : e.code === "INVALID_TOKEN" ? "This link has expired or was already used. Ask for a new one." : e.message ?? "That didn't work. Try again.";

/** Asks for a link by email. It says the same whether or not there's an account, so nobody can use it to find out. */
export function ForgotForm() {
  const [sent, setSent] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const ready = useReady();
  if (sent) return <div role="status" className="flex flex-col gap-4"><p>If there&apos;s an account for <strong className="break-words">{sent}</strong>, a link is on its way. It works for one hour.</p><p className="text-muted">Nothing after a few minutes? Look in your spam folder.</p><Link href="/sign-in" className="btn-quiet">Back to sign in</Link></div>;
  return (
    <form method="post" className="flex flex-col gap-4" onSubmit={async (e) => {
      e.preventDefault();
      const email = String(new FormData(e.currentTarget).get("email"));
      setBusy(true);
      setError("");
      const res = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" }).catch(() => null);
      if (res && !res.error) return setSent(email);
      setError(res?.error ? problem(res.error) : offline);
      setBusy(false);
    }}>
      <label className="flex flex-col gap-1.5">Email<input className="field" name="email" type="email" autoComplete="email" required /></label>
      {error && <p role="alert" className="text-danger">{error}</p>}
      <button className="btn-primary !min-h-14 text-lg" disabled={busy || !ready}>{busy ? "One moment…" : "Email me a link"}</button>
      <p><Link className="link" href="/sign-in">Back to sign in</Link></p>
    </form>
  );
}

/** Where the link in the email lands. */
export function ResetForm({ token }: { token?: string }) {
  const [done, setDone] = useState(false), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const ready = useReady();
  if (!token) return <><p className="text-muted">This link has expired or was already used.</p><Link href="/forgot-password" className="btn-primary">Get a new link</Link></>;
  if (done) return <><p role="status" className="text-done">Password changed. Every device has been signed out.</p><Link href="/sign-in" className="btn-primary">Sign in</Link></>;
  return (
    <form method="post" className="flex flex-col gap-4" onSubmit={async (e) => {
      e.preventDefault();
      setBusy(true);
      setError("");
      const res = await authClient.resetPassword({ token, newPassword: String(new FormData(e.currentTarget).get("password")) }).catch(() => null);
      if (res && !res.error) return setDone(true);
      setError(res?.error ? problem(res.error) : offline);
      setBusy(false);
    }}>
      <label className="flex flex-col gap-1.5">New password
        <input className="field" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={128} aria-describedby="pw" />
        <span id="pw" className="text-sm text-muted">At least 8 characters.</span>
      </label>
      {error && <p role="alert" className="text-danger">{error} {error.startsWith("This link") && <Link href="/forgot-password" className="link">Get a new link</Link>}</p>}
      <button className="btn-primary !min-h-14 text-lg" disabled={busy || !ready}>{busy ? "One moment…" : "Save password"}</button>
    </form>
  );
}
