"use server";
import { and, asc, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { alertGroups, type AlertGroup } from "@/lib/alerts";
import { auth, requireUser } from "@/lib/auth";
import type { Result } from "@/lib/coaching";
import { db } from "@/lib/db";
import { getPushKeys, isPushService, pushToCoach } from "@/lib/push";
import { alertRead, pushDevice, socialProfile } from "@/lib/schema";

/** Everything up to `upTo`, the moment the list was drawn, so one that arrives meanwhile stays new. */
export async function seeAlerts(upTo: number) {
  const user = await requireUser(), at = new Date(Math.min(Number(upTo) || 0, Date.now())).toISOString();
  await db.update(socialProfile).set({ alertsSeenAt: sql`greatest(${socialProfile.alertsSeenAt}, ${at}::timestamptz)` }).where(eq(socialProfile.userId, user.id));
  await db.delete(alertRead).where(and(eq(alertRead.userId, user.id), sql`${alertRead.at} <= ${at}::timestamptz`));
}
/** Opening a workout or a client's page reads what was about it. */
export async function seeTarget(target: string) {
  const user = await requireUser();
  if (!/^[wc]:[\w-]{1,64}$/.test(String(target))) return;
  await db.insert(alertRead).values({ userId: user.id, target }).onConflictDoUpdate({ target: [alertRead.userId, alertRead.target], set: { at: new Date() } });
  revalidatePath("/", "layout");
}

export async function setAlertGroup(group: AlertGroup, on: boolean): Promise<Result> {
  const user = await requireUser();
  if (!Object.hasOwn(alertGroups, group)) return { ok: false, error: "Unknown kind of notification." };
  const without = sql`array_remove(${socialProfile.mutedAlerts}, ${group})`;
  await db.update(socialProfile).set({ mutedAlerts: on === true ? without : sql`array_append(${without}, ${group})` }).where(eq(socialProfile.userId, user.id));
  revalidatePath("/settings");
  return { ok: true };
}

export async function getPushKey() {
  await requireUser();
  return (await getPushKeys()).publicKey;
}
const deviceInput = z.object({
  endpoint: z.string().max(1000).refine(isPushService), timeZone: z.string().max(64).refine((tz) => { try { new Intl.DateTimeFormat("en", { timeZone: tz }); return true; } catch { return false; } }),
  keys: z.object({ p256dh: z.string().regex(/^[\w-]{80,100}=*$/), auth: z.string().regex(/^[\w-]{16,40}=*$/) }),
});
export async function saveDevice(input: z.input<typeof deviceInput>): Promise<Result> {
  const session = await auth.api.getSession({ headers: await headers() }), read = deviceInput.safeParse(input);
  if (!session) return { ok: false, error: "Sign in again first." };
  if (!read.success) return { ok: false, error: "This browser's notification service isn't supported. Try Chrome, Edge, Firefox or Safari." };
  const { endpoint, keys, timeZone } = read.data, values = { userId: session.user.id, sessionId: session.session.id, ...keys, timeZone, updatedAt: new Date() };
  await db.insert(pushDevice).values({ endpoint, ...values }).onConflictDoUpdate({ target: pushDevice.endpoint, set: values });
  const all = await db.select({ endpoint: pushDevice.endpoint }).from(pushDevice).where(eq(pushDevice.userId, session.user.id)).orderBy(asc(pushDevice.updatedAt));
  for (const old of all.slice(0, Math.max(0, all.length - 10))) await db.delete(pushDevice).where(eq(pushDevice.endpoint, old.endpoint));
  return { ok: true };
}
export async function removeDevice(endpoint: string): Promise<Result> {
  const user = await requireUser();
  await db.delete(pushDevice).where(and(eq(pushDevice.endpoint, String(endpoint)), eq(pushDevice.userId, user.id)));
  return { ok: true };
}
export async function sendTest(): Promise<Result> {
  const user = await requireUser();
  const sent = await pushToCoach(user.id, null, { title: "Notifications work", body: "This is how news from your clients will look.", path: "/notifications", tag: "test", always: true });
  return sent ? { ok: true } : { ok: false, error: "The test didn't go through. Turn notifications off and on again, then try once more." };
}
