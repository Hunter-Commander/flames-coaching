"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Switch } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { alertGroups, type AlertGroup } from "@/lib/alerts";
import { useRun } from "@/lib/use-run";
import { seeAlerts, seeTarget, sendTest, setAlertGroup } from "~/lib/alert-actions";
import { keepPush, pushState, showCount, turnOffPush, turnOnPush, type PushState } from "~/lib/push-client";

/** `stamp` is when the server counted. The header outlives page changes, so it remembers here what was read since. */
export function Bell({ count, stamp, userId }: { count: number; stamp: number; userId: string }) {
  const router = useRouter(), path = usePathname(), here = path === "/notifications", [read, setRead] = useState(0), n = read === stamp ? 0 : count;
  const fresh = useRef(stamp);
  fresh.current = Math.max(fresh.current, stamp);
  useEffect(() => { if (here) setRead(stamp); }, [here, stamp]);
  useEffect(() => { showCount(n); }, [n]);
  useEffect(() => { keepPush(userId).catch(() => {}); }, [userId]);
  useEffect(() => { if (Date.now() - fresh.current > 60000) { fresh.current = Date.now(); router.refresh(); } }, [path, router]);
  useEffect(() => {
    const back = () => { if (document.visibilityState === "visible" && Date.now() - fresh.current > 30000) { fresh.current = Date.now(); router.refresh(); } };
    const news = (e: MessageEvent) => { if (e.data === "news") router.refresh(); };
    document.addEventListener("visibilitychange", back);
    navigator.serviceWorker?.addEventListener("message", news);
    return () => { document.removeEventListener("visibilitychange", back); navigator.serviceWorker?.removeEventListener("message", news); };
  }, [router]);
  return (
    <Link href="/notifications" aria-current={here ? "page" : undefined} aria-label={n ? `Notifications, ${n} new` : "Notifications"}
      className={`relative grid size-11 place-items-center rounded-full transition hover:brightness-125 ${here ? "pill" : "glass"}`}>
      <Icon name="bell" className="size-5.5" />
      {n > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-xs font-semibold tabular-nums text-on-accent">{n > 9 ? "9+" : n}</span>}
    </Link>
  );
}

export function SeeAlerts({ upTo }: { upTo: number }) {
  useEffect(() => { seeAlerts(upTo).catch(() => {}); }, [upTo]);
  return null;
}
export function SeeTarget({ target }: { target: string }) {
  useEffect(() => { seeTarget(target).catch(() => {}); }, [target]);
  return null;
}

const help: Partial<Record<PushState, string>> = {
  blocked: "Notifications are blocked for this site. Allow them in your browser's site settings, then come back here.",
  no: "This browser can't show notifications. Open Flames Coach in Chrome, Edge, Firefox or Safari.",
  iphone: "On an iPhone, tap Share, then Add to Home Screen. Open Flames Coach from there to turn notifications on.",
};
function usePush(userId: string) {
  const [state, setState] = useState<PushState | null>(null), { busy, run, error } = useRun();
  const look = () => pushState(userId).then(setState, () => setState("no"));
  useEffect(() => {
    look();
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);
  return { state, busy, error, turn: (on: boolean) => run(async () => { const r = await (on ? turnOnPush(userId) : turnOffPush()); await look(); return r; }) };
}

/** On the notifications page, until this phone gets them. */
export function PushOffer({ userId }: { userId: string }) {
  const { state, busy, error, turn } = usePush(userId);
  if (!state || state === "on") return null;
  return (
    <section aria-label="Notifications on this device" className="panel flex flex-col items-start gap-3 p-edge">
      <div><h2>Get these on your phone</h2><p className="mt-1 text-sm text-muted">{help[state] ?? "They arrive even when the app is closed. Between 10 at night and 7 in the morning they come without a sound."}</p></div>
      {error}
      {state === "off" && <button className="btn-primary" disabled={busy} onClick={() => turn(true)}>Turn on notifications</button>}
    </section>
  );
}

export function PushSettings({ userId, muted }: { userId: string; muted: AlertGroup[] }) {
  const { state, busy, error, turn } = usePush(userId), test = useRun(), kinds = useRun();
  const [sent, setSent] = useState(false), on = state === "on";
  return (
    <section id="notifications" aria-label="Notifications" className="panel flex scroll-mt-4 flex-col gap-4 p-edge">
      <h2>Notifications</h2>
      <Switch title="On this device" text={(state && help[state]) ?? "News from your clients, even when the app is closed. No sound between 10 at night and 7 in the morning."} on={on} works={!busy && (on || state === "off")} onClick={() => turn(!on)} />
      {error}
      {on && (
        <>
          <div className="flex flex-col gap-4 border-t border-line pt-4">
            {(Object.keys(alertGroups) as AlertGroup[]).map((g) => <Switch key={g} title={alertGroups[g][0]} text={alertGroups[g][1]} on={!muted.includes(g)} onClick={() => { if (!kinds.busy) kinds.run(() => setAlertGroup(g, muted.includes(g))); }} />)}
            {kinds.error}
          </div>
          <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
            <button className="btn-quiet !min-h-11" disabled={test.busy} onClick={() => { setSent(false); test.run(sendTest, () => setSent(true)); }}>Send a test</button>
            {test.error || <p role="status" className="min-w-0 flex-1 basis-40 text-sm text-muted">{sent ? "Sent. It should show up in a few seconds." : "These choices count on all your devices. The bell in the app always shows everything."}</p>}
          </div>
        </>
      )}
    </section>
  );
}
