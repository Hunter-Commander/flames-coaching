// Same functions as coach/lib/alert-actions.ts, writing the sample data. A preview can't send anything to a phone.
import type { AlertGroup } from "@/lib/alerts";
import type { Result } from "@/lib/coaching";
import { refresh } from "./navigation";
import { persist, state } from "./store";
const no = async (): Promise<Result> => ({ ok: false, error: "Notifications work in the real app, not in this preview." });
export async function seeAlerts(upTo: number) { state.social.alertsSeenAt = new Date(upTo); state.social.alertReads = []; persist(); }
export async function seeTarget(target: string) { state.social.alertReads = [...(state.social.alertReads ?? []), target]; persist(); refresh(); }
export async function setAlertGroup(g: AlertGroup, on: boolean): Promise<Result> { const m = (state.social.mutedAlerts ?? []).filter((x) => x !== g); state.social.mutedAlerts = on ? m : [...m, g]; persist(); refresh(); return { ok: true }; }
export const getPushKey = async (): Promise<string> => { throw new Error("Not in the preview"); };
export const saveDevice = (_: unknown) => no();
export const removeDevice = (_: unknown) => no();
export const sendTest = no;
