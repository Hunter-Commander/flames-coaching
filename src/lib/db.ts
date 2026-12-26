import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!url) throw new Error("DATABASE_URL is not set. See README.md.");

// Reuse one client across hot reloads in development.
const store = globalThis as unknown as { pg?: ReturnType<typeof postgres> };
// Prepared statements save a trip to the database on every query. Neon's pooler supports them (PgBouncer 1.21 or later).
const client = (store.pg ??= postgres(url, { max: 5, idle_timeout: 20, prepare: true }));

export const db = drizzle(client, { schema });
