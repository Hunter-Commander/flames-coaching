import "server-only";
import { eq } from "drizzle-orm";
import { db } from "./db";
import type { Details } from "./intake";
import type { Eating } from "./diet";
import { eating, intake } from "./schema";

/** A row without answers means they skipped the questions. */
export const readDetails = (r: typeof intake.$inferSelect): Details | null =>
  r.sex && r.age && r.cm && r.kg && r.activity && r.goal ? { sex: r.sex, age: r.age, cm: r.cm, kg: r.kg, activity: r.activity, goal: r.goal, share: r.share } : null;

/** `asked` is false until they have answered or skipped the welcome page. */
export async function getIntake(userId: string): Promise<{ asked: boolean; details: Details | null }> {
  const [row] = await db.select().from(intake).where(eq(intake.userId, userId));
  return { asked: !!row, details: row ? readDetails(row) : null };
}

export async function getEating(userId: string): Promise<Eating | null> {
  const [row] = await db.select({ diet: eating.diet, avoid: eating.avoid }).from(eating).where(eq(eating.userId, userId));
  return row ?? null;
}
