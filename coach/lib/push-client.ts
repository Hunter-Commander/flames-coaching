"use client";
import { getPushKey, removeDevice, saveDevice } from "~/lib/alert-actions";

export type PushState = "on" | "off" | "blocked" | "iphone" | "no";
const OWNER = "push-for";
const owner = (set?: string | null) => { try { if (set === null) localStorage.removeItem(OWNER); else if (set) localStorage.setItem(OWNER, set); return localStorage.getItem(OWNER); } catch { return null; } };
const iphone = () => /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const registered = async () => (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() ?? null;

/** A browser remembers its choice, but for another account on the same phone it counts as off. */
export async function pushState(userId: string): Promise<PushState> {
  if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) return iphone() ? "iphone" : "no";
  if (Notification.permission === "denied") return "blocked";
  if (Notification.permission !== "granted" || owner() !== userId) return "off";
  return (await registered().catch(() => null)) ? "on" : "off";
}

async function subscribe() {
  await navigator.serviceWorker.register("/sw.js");
  const { pushManager } = await navigator.serviceWorker.ready, key = await getPushKey(), old = await pushManager.getSubscription();
  const bytes = Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  const used = old?.options.applicationServerKey && new Uint8Array(old.options.applicationServerKey);
  if (old && used && used.length === bytes.length && used.every((b, i) => b === bytes[i])) return old;
  await old?.unsubscribe();
  return pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
}
const save = async (s: PushSubscription) => { const { endpoint, keys } = s.toJSON(); return saveDevice({ endpoint: endpoint!, keys: keys as { p256dh: string; auth: string }, timeZone: zone() }); };

export async function turnOnPush(userId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const answer = await Notification.requestPermission();
  if (answer !== "granted") return { ok: false, error: answer === "denied" ? "Your browser is blocking notifications for this site." : "Nothing changed. Choose Allow when your browser asks." };
  let result;
  try { result = await save(await subscribe()); } catch { return { ok: false, error: "Your browser couldn't set up notifications. Check your connection, then try again." }; }
  if (result.ok) owner(userId);
  return result;
}
export async function turnOffPush(): Promise<{ ok: true } | { ok: false; error: string }> {
  const s = await registered().catch(() => null), result = s ? await removeDevice(s.endpoint) : { ok: true as const };
  if (!result.ok) return result;
  await s?.unsubscribe().catch(() => {});
  owner(null);
  return result;
}
/** After signing in again, or when the browser changed its address, this phone picks up where it was. */
export async function keepPush(userId: string) {
  if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window) || Notification.permission !== "granted" || owner() !== userId) return;
  await save(await subscribe());
}
/** The number on the app's icon, and old notifications about things already read. */
export function showCount(n: number) {
  const nav = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void> };
  nav.setAppBadge?.(n).catch(() => {});
  if (!n && "serviceWorker" in navigator) navigator.serviceWorker.getRegistration().then((r) => r?.getNotifications()).then((all) => all?.forEach((x) => x.close())).catch(() => {});
}
