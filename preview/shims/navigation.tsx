// In-memory stand-ins for next/navigation, next/link and next/form.
import { useSyncExternalStore } from "react";
let path = "/today";
try { path = sessionStorage.getItem("preview-path") || path; } catch {}
let tick = 0;
const subs = new Set<() => void>();
const emit = () => { tick++; subs.forEach((f) => f()); };
export const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const current = () => path;
export const currentTick = () => tick;
export function go(to: string, scroll = true) {
  path = to.startsWith("?") ? path.split("?")[0] + to : to;
  try { sessionStorage.setItem("preview-path", path); } catch {}
  emit();
  if (scroll) scrollTo(0, 0);
}
export const refresh = emit;
(window as any).__go = go;

export class Redirect extends Error { constructor(public to: string) { super("redirect"); } }
export class Missing extends Error {}
export const redirect = (to: string): never => { throw new Redirect(to); };
export const notFound = (): never => { throw new Missing(); };
const router = { refresh, push: go, replace: (to: string) => go(to, false) };
export const useRouter = () => router;
export const usePathname = () => useSyncExternalStore(subscribe, () => path.split(/[?#]/)[0]);
