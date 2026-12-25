"use client";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { useReady } from "@/lib/use-ready";

export function SignOut() {
  const [failed, setFailed] = useState(false);
  return (
    <>
      <button className="btn-quiet" onClick={async () => {
        const res = await authClient.signOut().catch(() => null);
        if (res && !res.error) window.location.assign("/"); else setFailed(true);
      }}>Sign out</button>
      {failed && <p role="alert" className="text-danger">You&apos;re still signed in. Check your connection and try again.</p>}
    </>
  );
}

type Status = { ok: boolean; text: string } | null;

function PasswordForm({ button, danger, isNew, run }: {
  button: string; danger?: boolean; isNew?: boolean; run: (current: string, next: string) => Promise<Status>;
}) {
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  const ready = useReady();
  return (
    <form method="post" className="mt-4 flex max-w-sm flex-col gap-4" onSubmit={async (e) => {
      e.preventDefault();
      const form = e.currentTarget, f = new FormData(form);
      setBusy(true);
      const result = await run(String(f.get("current")), String(f.get("next") ?? ""))
        .catch(() => ({ ok: false, text: "Couldn't reach the server. Try again." }));
      setStatus(result);
      setBusy(false);
      if (result?.ok) form.reset();
    }}>
      <label className="flex flex-col gap-1.5">Current password
        <input className="field" type="password" name="current" autoComplete="current-password" required />
      </label>
      {isNew && (
        <label className="flex flex-col gap-1.5">New password
          <input className="field" type="password" name="next" autoComplete="new-password" minLength={8} maxLength={128} required />
          <span className="text-sm text-muted">At least 8 characters.</span>
        </label>
      )}
      {status && <p role="status" className={status.ok ? "text-done" : "text-danger"}>{status.text}</p>}
      <button className={`btn-quiet self-start ${danger ? "!text-danger" : ""}`} disabled={busy || !ready}>{button}</button>
    </form>
  );
}

export function AccountForms({ alsoDeletes = "plans, workouts, food, comments and the link to your coach" }: { alsoDeletes?: string }) {
  return (
    <section className="panel divide-y divide-line px-edge">
      <details className="py-4">
        <summary className="-my-2.5 py-2.5 font-medium">Change password</summary>
        <PasswordForm button="Change password" isNew run={async (currentPassword, newPassword) => {
          const { error } = await authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true });
          return error ? { ok: false, text: error.message ?? "That didn't work." }
            : { ok: true, text: "Password changed. Other devices have been signed out." };
        }} />
      </details>
      <details className="py-4">
        <summary className="-my-2.5 py-2.5 font-medium text-danger">Delete account</summary>
        <p className="mt-3 text-muted">This permanently deletes your account and everything in it: {alsoDeletes}.</p>
        <PasswordForm button="Delete my account" danger run={async (password) => {
          const { error } = await authClient.deleteUser({ password });
          if (error) return { ok: false, text: error.message ?? "That didn't work." };
          window.location.assign("/");
          return null;
        }} />
      </details>
    </section>
  );
}
