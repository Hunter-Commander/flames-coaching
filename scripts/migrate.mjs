// Applies pending database migrations. Runs on every Vercel build, before the app is built.
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || process.env.POSTGRES_URL;
const missing = [];
if (!url) missing.push("DATABASE_URL (Vercel project > Storage > create a Neon Postgres database)");
if (!process.env.BETTER_AUTH_SECRET)
  missing.push("BETTER_AUTH_SECRET (Vercel project > Settings > Environment Variables)");
if (missing.length) {
  console.error("Cannot continue. These environment variables are not set:\n  - " + missing.join("\n  - "));
  process.exit(1);
}

const client = postgres(url, { max: 1, onnotice: () => {} });
try {
  await migrate(drizzle(client), { migrationsFolder: "drizzle" });
  console.log("Database is up to date.");
} finally {
  await client.end();
}
