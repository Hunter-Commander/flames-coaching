"use client";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { isWay, wayNames, type Way } from "@/lib/sign-in-ways";
import { useReady } from "@/lib/use-ready";

/** What to say when Google or Apple sends someone back with `?error=`. `by` is which of them it was, if known. */
export function socialProblem(code?: string, by?: string) {
  if (!code) return "";
  const name = isWay(by) ? wayNames[by] : "";
  // The second is Apple's.
  if (code === "access_denied" || code === "user_cancelled_authorize") return `${name || "The"} sign-in was cancelled.`;
  if (code === "account_not_linked") return "There's already an account with that email. Sign in the way you usually do. You can connect others in Settings.";
  if (code === "email_does_not_match") return by === "apple" ? "Apple gave a different email from the one you use here, so it can't be connected." : `That ${name} account has a different email. Choose the one that matches your email here.`;
  if (code === "account_already_linked_to_different_user") return `That ${name} account is already used by another account here.`;
  return `${name || "That"} sign-in didn't work. Try again.`;
}

const GoogleLogo = () => (
    <svg viewBox="0 0 48 48" className="size-5 shrink-0" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
);
/* Shape from Simple Icons (https://simpleicons.org, CC0). The logo is Apple's trademark. */
const AppleLogo = () => <svg viewBox="0 0 24 24" className="-mt-0.5 size-5 shrink-0" fill="currentColor" aria-hidden="true"><path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" /></svg>;

/** Google's and Apple's rules fix the logos, their colours and the wording. */
export function SocialButton({ by, connect, to, back, onError, className = "" }: { by: Way; connect?: boolean; to: string; back: string; onError: (text: string) => void; className?: string }) {
  const [busy, setBusy] = useState(false);
  const ready = useReady();
  // Going back from their page can bring this page back exactly as it was left.
  useEffect(() => {
    const reset = (e: PageTransitionEvent) => { if (e.persisted) setBusy(false); };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);
  return (
    <button type="button" className={`${by === "apple" ? "btn-apple" : "btn-google"} ${className}`} disabled={busy || !ready} onClick={async () => {
      setBusy(true);
      onError("");
      const go = { provider: by, callbackURL: to, errorCallbackURL: `${back}${back.includes("?") ? "&" : "?"}by=${by}` };
      const res = await (connect ? authClient.linkSocial(go) : authClient.signIn.social(go)).catch(() => null);
      if (res && !res.error) return;
      onError(!res ? "Couldn't reach the server. Check your connection and try again." : res.error?.status === 429 ? "Too many attempts. Wait a minute, then try again." : socialProblem("failed", by));
      setBusy(false);
    }}>
      {by === "google" ? <GoogleLogo /> : <AppleLogo />}
      Continue with {wayNames[by]}
    </button>
  );
}

/** The buttons on the front page, for new and returning people alike. Problems on the other side are explained on the sign-in page. */
export function SocialStart({ ways }: { ways: Way[] }) {
  const [error, setError] = useState("");
  return (
    <>
      {ways.map((by) => <SocialButton key={by} by={by} to="/today" back="/sign-in" onError={setError} className="!min-h-14 text-lg sm:!px-8" />)}
      {error && <p role="alert" className="text-danger sm:basis-full">{error}</p>}
    </>
  );
}
