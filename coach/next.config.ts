import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { NextConfig } from "next";

// On your own computer both apps read the same .env.local.
const env = resolve(import.meta.dirname, "../.env.local"), root = resolve(import.meta.dirname, "..");
if (existsSync(env)) process.loadEnvFile(env);
if (!/^https?:\/\/[^/]+/.test(process.env.BARLOAD_URL ?? "")) throw new Error("Set BARLOAD_URL to the address of Flames Coaching, such as https://flamescoaching.vercel.app. Invite links open there.");

const config: NextConfig = {
  poweredByHeader: false,
  // Shared code lives in ../src.
  turbopack: { root }, outputFileTracingRoot: root,
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "X-Frame-Options", value: "DENY" }, { key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    ] }];
  },
};
export default config;
