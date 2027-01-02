import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./db";
import { canTakeGoogle, copyGooglePhoto, PATH } from "./photo";
import { mailOn, sendResetLink } from "./mail";
import * as schema from "./schema";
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
/** The Google button only shows once both keys are set. */
export const googleOn = !!clientId && !!clientSecret;

export const auth = betterAuth({
  baseURL: { allowedHosts: hosts, protocol: process.env.VERCEL ? "https" : "http" },
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: {
    enabled: true, minPasswordLength: 8, revokeSessionsOnPasswordReset: true,
    ...(mailOn && { sendResetPassword: ({ user, url }) => sendResetLink(user.email, url) }),
  },
  // The email goes out after the answer, so how long that takes doesn't give away who has an account.
  advanced: { backgroundTasks: { handler: (task) => after(() => task) } },
  // Emails aren't checked at sign-up, so Google never joins an existing account by itself: whoever made it might not own the
  // address. People connect it in Settings, signed in with their password.
  socialProviders: clientId && clientSecret ? { google: { clientId, clientSecret, prompt: "select_account" } } : {},
  account: { encryptOAuthTokens: true, accountLinking: { disableImplicitLinking: true } },
  databaseHooks: { account: {
    create: { after: async (a) => { if (a.providerId === "google") await copyGooglePhoto(a.userId); } },
    update: { after: async (a) => { if (a.providerId === "google") await copyGooglePhoto(a.userId); } },
  } },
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
  // Signed up with Google before pictures were copied.
  if (session?.user.image && !session.user.image.startsWith(PATH)) after(() => copyGooglePhoto(session.user.id));
  return session ? { ...session.user, image: session.user.image?.startsWith(PATH) ? session.user.image : null, unit: (session.user.unit === "lb" ? "lb" : "kg") as Unit } : null;
});

/** The ways this person can sign in. `google` is the id that disconnecting needs. */
export async function getSignInMethods(userId: string) {
  const rows = await db.select({ id: schema.account.id, by: schema.account.providerId, idToken: schema.account.idToken }).from(schema.account).where(eq(schema.account.userId, userId));
  const google = rows.find((r) => r.by === "google");
  return { password: rows.some((r) => r.by === "credential"), google: google?.id ?? null, googleOn, googlePhoto: !!google && await canTakeGoogle(userId, google.idToken) };
}

export async function requireUser() {
  return (await getUser()) ?? redirect("/sign-in");
}
