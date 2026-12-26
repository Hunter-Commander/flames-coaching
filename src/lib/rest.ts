import { APP_NAME } from "./brand";
import { dropDraft, readDraft, writeDraft } from "./draft";
import { cue, isOn } from "./feedback";

/**
 * The rest between sets. It lives outside the workout screen and on the device, so it runs on while you look
 * something up, switch apps, or reopen the app after the phone closed it.
 */
export type Rest = { workout: string; end: number; total: number; next: string; /** It ended while you were away. */ over?: boolean };
const KEY = "rest", LATE = 3000;

let rest: Rest | null = null, loaded = false;
let timers: ReturnType<typeof setTimeout>[] = [];
const listeners = new Set<() => void>();
export const watchRest = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const getRest = () => rest;

export function setRest(next: Rest | null) {
  timers.forEach(clearTimeout);
  timers = [];
  rest = next && (next.over || next.end > Date.now()) ? next : null;
  if (rest) writeDraft(KEY, rest); else dropDraft(KEY);
  if (rest && !rest.over) {
    const end = rest.end;
    for (const left of [3, 2, 1, 0]) {
      const due = end - left * 1000;
      if (due >= Date.now()) timers.push(setTimeout(() => beat(left, Date.now() - due), due - Date.now()));
    }
  }
  listeners.forEach((f) => f());
}

/** What to do after this rest, for the alert. */
export function nameNext(next: string) {
  if (!rest || rest.next === next) return;
  rest.next = next;
  writeDraft(KEY, rest);
}

function beat(left: number, late: number) {
  // A phone that was asleep runs these late. An old beep would only confuse.
  if (late < (left ? 900 : LATE)) cue(left ? "count" : "go");
  if (left || !rest) return listeners.forEach((f) => f());
  const away = document.visibilityState === "hidden";
  if (away && late < LATE) alertRestOver(rest);
  setRest(away || late >= LATE ? { ...rest, over: true } : null);
}

/** Picks up a rest that was running when the app was closed. */
export function resumeRest() {
  if (loaded) return;
  loaded = true;
  const kept = readDraft<Rest>(KEY, 1);
  if (kept && !rest) setRest(kept.end > Date.now() ? kept : { ...kept, over: true });
  if (canAlert() === "yes" && isOn("alert")) navigator.serviceWorker.register("/sw.js").catch(() => {});
}

/* ---------- Alerts while another app is open ---------- */

const applePhone = () => /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
/** iPhones pause web apps in the background, so nothing could send the alert there. */
export function canAlert(): "yes" | "ask" | "blocked" | "no" | "apple" {
  if (typeof window === "undefined") return "no";
  if (applePhone()) return "apple";
  if (!("Notification" in window) || !("serviceWorker" in navigator)) return "no";
  return Notification.permission === "granted" ? "yes" : Notification.permission === "denied" ? "blocked" : "ask";
}
export async function askForAlerts() {
  if (canAlert() === "ask") await Notification.requestPermission();
  if (canAlert() !== "yes") return false;
  return navigator.serviceWorker.register("/sw.js").then(() => true, () => false);
}
function alertRestOver({ workout, next }: Rest) {
  if (!isOn("alert") || canAlert() !== "yes") return;
  const options = { body: next ? `Next: ${next}` : APP_NAME, tag: "rest", renotify: true, icon: "/icon-192.png", vibrate: isOn("haptics") ? [220, 90, 220, 90, 320] : [], data: `/workout/${workout}` };
  navigator.serviceWorker.getRegistration().then((r) => r?.showNotification("Rest over", options)).catch(() => {});
}
/** Back in the app, the alert has done its job. */
export function clearAlert() {
  if (canAlert() === "yes") navigator.serviceWorker.getRegistration().then((r) => r?.getNotifications({ tag: "rest" })).then((all) => all?.forEach((n) => n.close())).catch(() => {});
}
