"use client";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { useReady } from "@/lib/use-ready";

/** What to say when Google sends someone back with `?error=`. */
export function googleProblem(code?: string) {
  if (!code) return "";
  if (code === "access_denied") return "Google sign-in was cancelled.";
  if (code === "account_not_linked") return "There's already an account with that email. Sign in with your password, then connect Google in Settings.";
  if (code === "email_does_not_match") return "That Google account has a different email. Choose the one that matches your email here.";
  if (code === "account_already_linked_to_different_user") return "That Google account is already used by another account here.";
  return "Google sign-in didn't work. Try again.";
}

/** Google's rules fix the logo, its colours and the wording. */
export function GoogleButton({ connect, to, back, onError, className = "" }: { connect?: boolean; to: string; back: string; onError: (text: string) => void; className?: string }) {
  const [busy, setBusy] = useState(false);
  const ready = useReady();
  // Going back from Google can bring this page back exactly as it was left.
  useEffect(() => {
    const reset = (e: PageTransitionEvent) => { if (e.persisted) setBusy(false); };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);
  return (
    <button type="button" className={`btn-google ${className}`} disabled={busy || !ready} onClick={async () => {
      setBusy(true);
      onError("");
      const go = { provider: "google" as const, callbackURL: to, errorCallbackURL: back };
      const res = await (connect ? authClient.linkSocial(go) : authClient.signIn.social(go)).catch(() => null);
      if (res && !res.error) return;
      onError(!res ? "Couldn't reach the server. Check your connection and try again." : res.error?.status === 429 ? "Too many attempts. Wait a minute, then try again." : googleProblem("failed"));
      setBusy(false);
    }}>
      <svg viewBox="0 0 48 48" className="size-5 shrink-0" aria-hidden="true">
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </svg>
      Continue with Google
    </button>
  );
}

/** The button on the front page, for new and returning people alike. Problems on Google's side are explained on the sign-in page. */
export function GoogleStart() {
  const [error, setError] = useState("");
  return (
    <>
      <GoogleButton to="/today" back="/sign-in" onError={setError} className="!min-h-14 text-lg sm:!px-8" />
      {error && <p role="alert" className="text-danger sm:basis-full">{error}</p>}
    </>
  );
}
