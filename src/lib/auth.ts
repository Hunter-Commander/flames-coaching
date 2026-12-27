import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { appleSecret } from "./apple";
import { db } from "./db";
import * as schema from "./schema";
import type { Way } from "./sign-in-ways";
import type { Unit } from "./units";

// Only this project's own hosts are trusted. "*.vercel.app" would trust every site on Vercel.
const hosts = [
  process.env.VERCEL_PROJECT_PRODUCTION_URL,
  process.env.VERCEL_URL,
  process.env.VERCEL_BRANCH_URL,
  ...(process.env.APP_HOSTS ?? "").split(",").map((h) => h.trim()),
  ...(process.env.VERCEL ? [] : ["localhost:*"]),
].filter((h): h is string => !!h);

const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret } = process.env;
const google = clientId && clientSecret ? { clientId, clientSecret, prompt: "select_account" as const } : null, apple = appleSecret();
/** A button only shows once its keys are set. */
export const ways: Way[] = [...(google ? ["google" as const] : []), ...(apple ? ["apple" as const] : [])];

export const auth = betterAuth({
  baseURL: { allowedHosts: hosts, protocol: process.env.VERCEL ? "https" : "http" },
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: { enabled: true, minPasswordLength: 8 },
  // Emails aren't checked at sign-up, so Google and Apple never join an existing account by itself: whoever made it might not own the
  // address. People connect them in Settings, signed in with their password.
  socialProviders: {
    ...(google && { google }),
    // Apple gives the name only the first time, and only if they agree. The welcome page asks for it anyway.
    ...(apple && { apple: { ...apple, mapProfileToUser: (p: { name?: string; email?: string }) => ({ name: p.name || (p.email && !p.email.endsWith("@privaterelay.appleid.com") ? p.email.split("@")[0] : "New member") }) } }),
  },
  // Apple sends people back with a form from its own address.
  trustedOrigins: apple ? ["https://appleid.apple.com"] : [],
  account: { encryptOAuthTokens: true, accountLinking: { disableImplicitLinking: true } },
  onAPIError: { errorURL: "/sign-in" },
  user: {
    additionalFields: { unit: { type: "string", defaultValue: "kg", input: false } },
    deleteUser: { enabled: true },
  },
  // Serverless instances don't share memory, so attempts are counted in the database.
  rateLimit: { storage: "database" },
  telemetry: { enabled: false },
});

export const getUser = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  return session ? { ...session.user, unit: (session.user.unit === "lb" ? "lb" : "kg") as Unit } : null;
});

/** The ways this person can sign in. `google` and `apple` are the ids that disconnecting needs. */
export async function getSignInMethods(userId: string) {
  const rows = await db.select({ id: schema.account.id, by: schema.account.providerId }).from(schema.account).where(eq(schema.account.userId, userId));
  const id = (by: Way) => rows.find((r) => r.by === by)?.id ?? null;
  return { password: rows.some((r) => r.by === "credential"), google: id("google"), apple: id("apple"), ways };
}

export async function requireUser() {
  return (await getUser()) ?? redirect("/sign-in");
}
