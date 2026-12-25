import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./db";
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

export const auth = betterAuth({
  baseURL: { allowedHosts: hosts, protocol: process.env.VERCEL ? "https" : "http" },
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: { enabled: true, minPasswordLength: 8 },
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

export async function requireUser() {
  return (await getUser()) ?? redirect("/sign-in");
}
