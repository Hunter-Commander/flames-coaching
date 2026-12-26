import { useSyncExternalStore } from "react";

// The address of the page that was tapped and is still on its way.
let going: string | null = null;
const subs = new Set<() => void>();
export const setGoing = (to: string | null) => { if (to !== going) { going = to; subs.forEach((f) => f()); } };
const watch = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useGoing = () => useSyncExternalStore(watch, () => going, () => null);
