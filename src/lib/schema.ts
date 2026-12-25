import { relations, sql } from "drizzle-orm";
import {
  bigint, boolean, doublePrecision, index, integer, pgTable, text, timestamp, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";

const ts = (name: string) => timestamp(name, { withTimezone: true });

/* ---------- Accounts (shape required by Better Auth) ---------- */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  unit: text("unit").notNull().default("kg"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

const userRef = () => text("user_id").notNull().references(() => user.id, { onDelete: "cascade" });

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: ts("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: userRef(),
}, (t) => [index().on(t.userId)]);

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: userRef(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: ts("access_token_expires_at"),
  refreshTokenExpiresAt: ts("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
}, (t) => [index().on(t.userId)]);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: ts("expires_at").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
}, (t) => [index().on(t.identifier)]);

export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

/* ---------- Training ---------- */

export const plan = pgTable("plan", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: userRef(),
  name: text("name").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
}, (t) => [index().on(t.userId)]);

export const planExercise = pgTable("plan_exercise", {
  id: uuid("id").primaryKey().defaultRandom(),
  planId: uuid("plan_id").notNull().references(() => plan.id, { onDelete: "cascade" }),
  slug: text("slug").notNull(),
  position: integer("position").notNull(),
  sets: integer("sets").notNull(),
  reps: integer("reps").notNull(),
  restSeconds: integer("rest_seconds").notNull(),
}, (t) => [index().on(t.planId)]);

export const workout = pgTable("workout", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: userRef(),
  planId: uuid("plan_id").references(() => plan.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  startedAt: ts("started_at").notNull().defaultNow(),
  finishedAt: ts("finished_at"),
}, (t) => [
  index().on(t.userId, t.startedAt),
  // A person can only have one workout in progress.
  uniqueIndex("one_active_workout").on(t.userId).where(sql`${t.finishedAt} is null`),
]);

export const workoutSet = pgTable("workout_set", {
  id: uuid("id").primaryKey().defaultRandom(),
  workoutId: uuid("workout_id").notNull().references(() => workout.id, { onDelete: "cascade" }),
  slug: text("slug").notNull(),
  exercisePosition: integer("exercise_position").notNull(),
  position: integer("position").notNull(),
  /** Always kilograms; converted for display. */
  weight: doublePrecision("weight").notNull().default(0),
  reps: integer("reps").notNull().default(0),
  restSeconds: integer("rest_seconds").notNull().default(90),
  done: boolean("done").notNull().default(false),
}, (t) => [index().on(t.workoutId), index().on(t.slug)]);

export const planRelations = relations(plan, ({ many }) => ({ exercises: many(planExercise) }));
export const planExerciseRelations = relations(planExercise, ({ one }) => ({
  plan: one(plan, { fields: [planExercise.planId], references: [plan.id] }),
}));
export const workoutRelations = relations(workout, ({ many }) => ({ sets: many(workoutSet) }));
export const workoutSetRelations = relations(workoutSet, ({ one }) => ({
  workout: one(workout, { fields: [workoutSet.workoutId], references: [workout.id] }),
}));
