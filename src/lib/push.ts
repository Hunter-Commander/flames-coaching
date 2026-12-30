import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { after } from "next/server";
import type { AlertGroup } from "./alerts";
import { getAlerts } from "./alert-queries";
import { db } from "./db";
import { appKey, coaching, pushDevice, socialProfile } from "./schema";

/** `tag` replaces an earlier notification about the same thing instead of adding one. */
export type Push = { title: string; body?: string; path: string; tag: string; /** Shown even with the app open. */ always?: boolean };

/** The services browsers use. The address comes from the browser, so anything else is refused. */
const services = [/^fcm\.googleapis\.com$/, /^([\w-]+\.)*push\.services\.mozilla\.com$/, /^([\w-]+\.)*push\.apple\.com$/, /^([\w-]+\.)*notify\.windows\.com$/, ...(process.env.VERCEL ? [] : [/^localhost$/])];
export function isPushService(endpoint: string) {
  try { const u = new URL(endpoint); return u.protocol === "https:" && !u.username && (!u.port || !process.env.VERCEL) && services.some((s) => s.test(u.hostname)); } catch { return false; }
}

/** The pair that signs notifications. Made once, on first use, and shared by both apps through the database. */
export async function getPushKeys() {
  const find = async () => (await db.select().from(appKey).where(eq(appKey.name, "push")))[0];
  const known = await find();
  if (known) return known;
  const { generateVAPIDKeys } = await import("web-push"), pair = generateVAPIDKeys();
  await db.insert(appKey).values({ name: "push", ...pair }).onConflictDoNothing();
  return (await find())!;
}

/** Sends to every browser where this coach turned notifications on. Returns how many took it. */
export async function pushToCoach(coachId: string, group: AlertGroup | null, message: Push): Promise<number> {
  const devices = await db.select().from(pushDevice).where(eq(pushDevice.userId, coachId));
  if (!devices.length) return 0;
  const [profile] = await db.select().from(socialProfile).where(eq(socialProfile.userId, coachId));
  if (!profile?.coaching || (group && profile.mutedAlerts.includes(group))) return 0;
  const [{ sendNotification }, keys, alerts] = await Promise.all([import("web-push"), getPushKeys(), getAlerts(coachId, devices[0].timeZone)]);
  const payload = JSON.stringify({ ...message, body: message.body?.slice(0, 180), count: alerts.filter((a) => a.unread).length });
  const vapidDetails = { subject: `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL || "flamescoach.vercel.app"}`, publicKey: keys.publicKey, privateKey: keys.privateKey };
  const results = await Promise.all(devices.map(async (d) => {
    try {
      await sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, payload, { vapidDetails, TTL: 24 * 3600, urgency: "high", timeout: 8000 });
      return true;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) return d.endpoint; // The browser took its permission back.
      console.error("Notification not sent", status ?? (e as Error).message);
      return false;
    }
  }));
  const dead = results.filter((r) => typeof r === "string");
  if (dead.length) await db.delete(pushDevice).where(and(eq(pushDevice.userId, coachId), inArray(pushDevice.endpoint, dead)));
  return results.filter((r) => r === true).length;
}

/** Tells this client's coach, once the client has their answer. A failure here never reaches the client. */
export function tellCoach(clientId: string, group: AlertGroup, write: () => Push | null | Promise<Push | null>) {
  after(async () => {
    try {
      const [pair] = await db.select({ coachId: coaching.coachId }).from(coaching).where(eq(coaching.clientId, clientId));
      const message = pair && await write();
      if (message) await pushToCoach(pair.coachId, group, message);
    } catch (e) { console.error("Coach not notified", (e as Error).message); }
  });
}
