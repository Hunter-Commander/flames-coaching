"use client";
import { useRef, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { clearDrafts } from "@/lib/draft";
import { useReady } from "@/lib/use-ready";
import { wayNames, type Way } from "@/lib/sign-in-ways";
import { SocialButton, socialProblem } from "./social";
import { ConfirmSheet } from "./submit";

export function SignOut() {
  const [failed, setFailed] = useState(false);
  return (
    <>
      <button className="btn-quiet" onClick={async () => {
        const res = await authClient.signOut().catch(() => null);
        if (res && !res.error) { clearDrafts(); window.location.assign("/"); } else setFailed(true);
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

const old = "It's been a while since you signed in. Sign out, sign in again, then try once more.";
const whyNot = (error: { code?: string; message?: string }) => error.code?.startsWith("SESSION") ? old : error.message ?? "That didn't work. Try again.";

/** For people without a password: a sheet asks first, and signing in recently stands in for the password. */
function DeleteWithoutPassword() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const sheet = useRef<HTMLDialogElement>(null);
  return (
    <div className="mt-4 flex flex-col items-start gap-4">
      {error && <p role="alert" className="text-danger">{error}</p>}
      <button className="btn-quiet !text-danger" onClick={() => sheet.current?.showModal()}>Delete my account</button>
      <ConfirmSheet ref={sheet} title="Delete your account?" text="Everything in it is deleted for good. This can't be undone." button={
        <button className="btn-danger w-full" disabled={busy} onClick={async () => {
          setBusy(true);
          const res = await authClient.deleteUser({}).catch(() => null);
          if (res && !res.error) return window.location.assign("/");
          setError(res?.error ? whyNot(res.error) : "Couldn't reach the server. Try again.");
          setBusy(false);
          sheet.current?.close();
        }}>Delete account</button>} />
    </div>
  );
}

export type SignInMethods = { password: boolean; google: string | null; apple: string | null; ways: Way[] };

function Social({ by, methods, problem }: { by: Way; methods: SignInMethods; problem?: string }) {
  // With a password or the other one connected, this one can go.
  const id = methods[by], spare = methods.password || (["google", "apple"] as const).some((w) => w !== by && methods[w] && methods.ways.includes(w));
  const [error, setError] = useState(() => socialProblem(problem, by));
  const [busy, setBusy] = useState(false);
  if (!id && !methods.ways.includes(by)) return null;
  return (
    <div className="flex flex-col gap-3 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1 basis-48"><h2 className="!text-base">{wayNames[by]}</h2>
          <p className="text-sm text-muted">{!id ? "Connect it to sign in with it too." : spare ? "Connected. You can sign in with it." : "This is how you sign in."}</p></div>
        {!id ? <SocialButton by={by} connect to="/settings" back="/settings" onError={setError} />
          : spare && <button className="btn-quiet" disabled={busy} onClick={async () => {
            setBusy(true);
            const res = await authClient.unlinkAccount({ accountId: id }).catch(() => null);
            if (res && !res.error) return window.location.assign("/settings");
            setError(res?.error ? whyNot(res.error) : "Couldn't reach the server. Try again.");
            setBusy(false);
          }}>Disconnect</button>}
      </div>
      {error && <p role="alert" className="text-danger">{error}</p>}
    </div>
  );
}

export function AccountForms({ methods, problem, by, alsoDeletes = "plans, workouts, food, comments and the link to your coach" }: { methods: SignInMethods; problem?: string; by?: string; alsoDeletes?: string }) {
  return (
    <section aria-label="Sign-in and account" className="panel divide-y divide-line px-edge">
      {(["google", "apple"] as const).map((w) => <Social key={w} by={w} methods={methods} problem={by === w || (!by && w === "google") ? problem : undefined} />)}
      {methods.password && <details className="py-4">
        <summary className="-my-2.5 py-2.5 font-medium">Change password</summary>
        <PasswordForm button="Change password" isNew run={async (currentPassword, newPassword) => {
          const { error } = await authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true });
          return error ? { ok: false, text: error.message ?? "That didn't work." }
            : { ok: true, text: "Password changed. Other devices have been signed out." };
        }} />
      </details>}
      <details className="py-4">
        <summary className="-my-2.5 py-2.5 font-medium text-danger">Delete account</summary>
        <p className="mt-3 text-muted">This permanently deletes your account and everything in it: {alsoDeletes}.</p>
        {!methods.password ? <DeleteWithoutPassword /> : <PasswordForm button="Delete my account" danger run={async (password) => {
          const { error } = await authClient.deleteUser({ password });
          if (error) return { ok: false, text: error.message ?? "That didn't work." };
          window.location.assign("/");
          return null;
        }} />}
      </details>
    </section>
  );
}
