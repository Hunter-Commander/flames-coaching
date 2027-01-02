import type { AlertGroup } from "./alerts";
import type { Advice, Feeling } from "./check-in";
import type { Allergen, Diet } from "./diet";
import { relations, sql } from "drizzle-orm";
import {
  type AnyPgColumn, bigint, boolean, customType, date, doublePrecision, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";

import type { Meal, MealItem } from "./food";
import type { NotionProblem } from "./notion-problems";
import type { PlanSet } from "./plan-sets";
import type { Unit } from "./units";

/** Warm-ups are logged but never count towards volume, records or suggestions. */
export type SetKind = "work" | "warmup" | "drop" | "failure";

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

const bytes = customType<{ data: Buffer }>({ dataType: () => "bytea" });
const userRef = () => text("user_id").notNull().references(() => user.id, { onDelete: "cascade" });

/** A profile picture. Without data, the person removed theirs. */
export const userPhoto = pgTable("user_photo", {
  userId: userRef().primaryKey(),
  /** Its public address, new for every picture. */
  id: uuid("id").notNull().unique(),
  data: bytes("data"),
  type: text("type"),
  /** Google's address of it, when it was copied from there. */
  google: text("google"),
});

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
  /** Set while the coach who sent this routine still coaches this person. */
  coachId: text("coach_id").references(() => user.id, { onDelete: "set null" }),
  /** The coach's own routine this is a copy of, so sending it again updates the copy. */
  sourceId: uuid("source_id").references((): AnyPgColumn => plan.id, { onDelete: "set null" }),
  /** On a coach's own routine: made for this one client, and nobody else can get it. */
  forClientId: text("for_client_id").references(() => user.id, { onDelete: "set null" }),
  coachNote: text("coach_note"),
  sentAt: ts("sent_at"),
  /** The coach's schedule: weekdays (1 is Monday), for this many weeks counted from the start day. All three or none. */
  days: integer("days").array(),
  weeks: integer("weeks"),
  startsOn: date("starts_on", { mode: "string" }),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
}, (t) => [index().on(t.userId), index().on(t.coachId), uniqueIndex("one_copy_per_client").on(t.userId, t.sourceId)]);

export const planExercise = pgTable("plan_exercise", {
  id: uuid("id").primaryKey().defaultRandom(),
  planId: uuid("plan_id").notNull().references(() => plan.id, { onDelete: "cascade" }),
  slug: text("slug").notNull(),
  position: integer("position").notNull(),
  sets: integer("sets").notNull(),
  reps: integer("reps").notNull(),
  restSeconds: integer("rest_seconds").notNull(),
  /** Every set on its own, when they aren't all the same. The three columns above then describe the main ones. */
  setList: jsonb("set_list").$type<PlanSet[]>(),
  /** Done back to back with the exercise before it, as in a superset. See groups.ts. */
  linked: boolean("linked").notNull().default(false),
}, (t) => [index().on(t.planId)]);

/** A person following one of the programs in programs.ts. */
export const programRun = pgTable("program_run", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: userRef(),
  programId: text("program_id").notNull(),
  startedAt: ts("started_at").notNull().defaultNow(),
  endedAt: ts("ended_at"),
}, (t) => [index().on(t.userId), uniqueIndex("one_active_program").on(t.userId).where(sql`${t.endedAt} is null`)]);

export const bodyWeight = pgTable("body_weight", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: userRef(),
  day: date("day", { mode: "string" }).notNull(),
  /** Kilograms. */
  weight: doublePrecision("weight").notNull(),
}, (t) => [uniqueIndex("one_weight_per_day").on(t.userId, t.day)]);

/** What the welcome page asked. A row without answers means it was skipped. */
export const intake = pgTable("intake", {
  userId: userRef().primaryKey(),
  sex: text("sex").$type<"male" | "female">(),
  age: integer("age"),
  cm: doublePrecision("height_cm"),
  kg: doublePrecision("weight_kg"),
  activity: text("activity").$type<"low" | "light" | "medium" | "high">(),
  goal: text("goal").$type<"lose" | "keep" | "gain">(),
  /** Whether their coach may see these answers. Off again when they leave a coach. */
  share: boolean("share").notNull().default(false),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

/** What someone eats and leaves out, for their meal plan. A coach sees it only while `intake.share` is on. */
export const eating = pgTable("eating", {
  userId: userRef().primaryKey(),
  diet: text("diet").$type<Diet>().notNull(),
  avoid: text("avoid").array().$type<Allergen[]>().notNull(),
});

/** One check-in a week. The weight is also saved in `body_weight`. */
export const checkIn = pgTable("check_in", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: userRef(),
  /** The Monday of its week. */
  week: date("week", { mode: "string" }).notNull(),
  day: date("day", { mode: "string" }).notNull(),
  kg: doublePrecision("weight_kg").notNull(),
  energy: text("energy").$type<Feeling>().notNull(),
  sleep: text("sleep").$type<Feeling>().notNull(),
  hunger: text("hunger").$type<Feeling>().notNull(),
  note: text("note"),
  /** The coach it was sent to. Nobody else can open it, and leaving that coach clears it. */
  sentTo: text("sent_to").references(() => user.id, { onDelete: "set null" }),
  /** What the app made of the numbers on that day, see check-in.ts. */
  advice: jsonb("advice").$type<Advice>().notNull(),
  decision: text("decision").$type<"took" | "kept">(),
  reply: text("reply"),
  /** When it first reached the coach. Changing it afterwards doesn't move this. */
  sentAt: ts("sent_at"),
  answeredAt: ts("answered_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("one_check_in_per_week").on(t.userId, t.week), index().on(t.sentTo)]);

/** Kept apart, so lists of check-ins never load the pictures. */
export const checkInPhoto = pgTable("check_in_photo", {
  checkInId: uuid("check_in_id").primaryKey().references(() => checkIn.id, { onDelete: "cascade" }),
  jpeg: bytes("jpeg").notNull(),
});

/* ---------- Food ---------- */

const macros = {
  kcal: doublePrecision("kcal").notNull(), protein: doublePrecision("protein").notNull(),
  carbs: doublePrecision("carbs").notNull(), fat: doublePrecision("fat").notNull(),
};
export const foodTarget = pgTable("food_target", {
  userId: userRef().primaryKey(), ...macros,
  /** Set when these came from the current coach. Cleared as soon as the person saves their own. */
  coachId: text("coach_id").references(() => user.id, { onDelete: "set null" }),
  setAt: ts("set_at"),
}, (t) => [index().on(t.coachId)]);

/** Foods people add themselves. Values are for one serving. */
export const ownFood = pgTable("own_food", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: userRef(),
  name: text("name").notNull(),
  serving: text("serving").notNull(),
  /** Grams in one serving, if known. */
  grams: doublePrecision("grams"),
  barcode: text("barcode"),
  ...macros,
  createdAt: ts("created_at").notNull().defaultNow(),
}, (t) => [index().on(t.userId)]);

/** Something eaten. Keeps its own copy of the values, so later edits to a food don't rewrite the past. */
export const foodEntry = pgTable("food_entry", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: userRef(),
  day: date("day", { mode: "string" }).notNull(),
  meal: text("meal").$type<Meal>().notNull(),
  /** "usda:<id>", "own:<id>" or "off:<barcode>". Null for a quick add. */
  foodKey: text("food_key"),
  name: text("name").notNull(),
  amount: doublePrecision("amount").notNull(),
  unit: text("unit").notNull(),
  ...macros,
  createdAt: ts("created_at").notNull().defaultNow(),
}, (t) => [index().on(t.userId, t.day)]);

export const savedMeal = pgTable("saved_meal", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: userRef(),
  name: text("name").notNull(),
  items: jsonb("items").$type<MealItem[]>().notNull(),
}, (t) => [index().on(t.userId)]);

export const exerciseNote = pgTable("exercise_note", {
  userId: userRef(),
  slug: text("slug").notNull(),
  note: text("note").notNull(),
}, (t) => [primaryKey({ columns: [t.userId, t.slug] })]);

/** Exercises someone tracks in the other unit than the one in their settings. */
export const exerciseUnit = pgTable("exercise_unit", {
  userId: userRef(),
  slug: text("slug").notNull(),
  unit: text("unit").$type<Unit>().notNull(),
}, (t) => [primaryKey({ columns: [t.userId, t.slug] })]);

export const workout = pgTable("workout", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: userRef(),
  planId: uuid("plan_id").references(() => plan.id, { onDelete: "set null" }),
  runId: uuid("run_id").references(() => programRun.id, { onDelete: "set null" }),
  programWeek: integer("program_week"),
  programDay: integer("program_day"),
  name: text("name").notNull(),
  startedAt: ts("started_at").notNull().defaultNow(),
  finishedAt: ts("finished_at"),
  /** The coach can't see it. */
  hidden: boolean("hidden").notNull().default(false),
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
  kind: text("kind").$type<SetKind>().notNull().default("work"),
  done: boolean("done").notNull().default(false),
  /** The whole exercise is done back to back with the one before it. The same on each of its sets. */
  linked: boolean("linked").notNull().default(false),
}, (t) => [index().on(t.workoutId), index().on(t.slug)]);

/* ---------- Coaching ---------- */

export const socialProfile = pgTable("social_profile", {
  userId: userRef().primaryKey(),
  /** The secret part of this person's invite link. */
  code: text("code").notNull().unique(),
  /** Turned on by people who coach others. Their invite link only works while it's on. */
  coaching: boolean("coaching").notNull().default(false),
  /** When they last looked at what their coach sent, and as a coach at the client list. */
  seenAt: ts("seen_at").notNull().defaultNow(),
  clientsSeenAt: ts("clients_seen_at").notNull().defaultNow(),
  /** When a coach last opened their notifications. */
  alertsSeenAt: ts("alerts_seen_at").notNull().defaultNow(),
  /** Kinds a coach doesn't want on their phone. The list in the app always has everything. */
  mutedAlerts: text("muted_alerts").array().$type<AlertGroup[]>().notNull().default(sql`'{}'`),
  /** Everything up to here has had its morning reminder. */
  remindedAt: ts("reminded_at"),
});

/** A client has one coach. The coach sees the client's workouts, never the other way round. */
export const coaching = pgTable("coaching", {
  clientId: text("client_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
  coachId: text("coach_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  shareFood: boolean("share_food").notNull().default(false),
  shareWeight: boolean("share_weight").notNull().default(false),
  createdAt: ts("created_at").notNull().defaultNow(),
}, (t) => [index().on(t.coachId)]);

/** One browser that shows a coach's notifications. It goes with the session, so signing out stops them there. */
export const pushDevice = pgTable("push_device", {
  endpoint: text("endpoint").primaryKey(),
  userId: userRef(),
  sessionId: text("session_id").notNull().references(() => session.id, { onDelete: "cascade" }),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  timeZone: text("time_zone").notNull(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
}, (t) => [index().on(t.userId), index().on(t.sessionId)]);

/** Keys both apps need and make themselves, such as the pair that signs notifications. */
export const appKey = pgTable("app_key", { name: text("name").primaryKey(), publicKey: text("public_key").notNull(), privateKey: text("private_key").notNull() });

/** A workout ("w:id") or client ("c:id") a coach opened since they last read all their notifications. */
export const alertRead = pgTable("alert_read", {
  userId: userRef(), target: text("target").notNull(), at: ts("at").notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.userId, t.target] })]);

/** A client who left by their own choice, so the coach can be told. */
export const departure = pgTable("departure", {
  clientId: text("client_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  coachId: text("coach_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  createdAt: ts("created_at").notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.coachId, t.clientId] })]);

export const workoutLike = pgTable("workout_like", {
  workoutId: uuid("workout_id").notNull().references(() => workout.id, { onDelete: "cascade" }),
  userId: userRef(),
  createdAt: ts("created_at").notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.workoutId, t.userId] }), index().on(t.userId)]);

export const workoutComment = pgTable("workout_comment", {
  id: uuid("id").primaryKey().defaultRandom(),
  workoutId: uuid("workout_id").notNull().references(() => workout.id, { onDelete: "cascade" }),
  userId: userRef(),
  text: text("text").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
}, (t) => [index().on(t.workoutId, t.createdAt), index().on(t.userId, t.createdAt)]);

export const planRelations = relations(plan, ({ many }) => ({ exercises: many(planExercise) }));
export const planExerciseRelations = relations(planExercise, ({ one }) => ({
  plan: one(plan, { fields: [planExercise.planId], references: [plan.id] }),
}));
export const workoutRelations = relations(workout, ({ many }) => ({ sets: many(workoutSet) }));
export const workoutSetRelations = relations(workoutSet, ({ one }) => ({
  workout: one(workout, { fields: [workoutSet.workoutId], references: [workout.id] }),
}));

/* ---------- Notion ---------- */

/** A coach's own Notion, where their clients and workouts are copied to. See notion.ts. */
export const notionLink = pgTable("notion_link", {
  userId: userRef().primaryKey(),
  /** The token the coach pasted, encrypted. It never goes back to the browser. */
  secret: text("secret").notNull(),
  /** Who Notion says wrote our blocks. */
  bot: text("bot").notNull(),
  workspace: text("workspace"),
  timeZone: text("time_zone").notNull(),
  /** The page everything goes under. Null until it's chosen. */
  rootId: text("root_id"),
  rootUrl: text("root_url"),
  rootTitle: text("root_title"),
  problem: text("problem").$type<NotionProblem>(),
  /** Goes up with every request to copy, so one that comes in during a run isn't missed. */
  wanted: integer("wanted").notNull().default(0),
  lockedUntil: ts("locked_until"),
  syncedAt: ts("synced_at"),
  /** Workouts finished from then on go in the training log. Null when the coach turned it off. */
  logFrom: ts("log_from").default(sql`now() - interval '30 days'`),
  weekly: boolean("weekly").notNull().default(true),
});

/** What a client did in one week, as it was when that week ended. Plans change later, and this shouldn't. */
export const notionWeek = pgTable("notion_week", {
  userId: userRef(),
  clientId: text("client_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  /** Its Monday. */
  week: date("week", { mode: "string" }).notNull(),
  workouts: integer("workouts").notNull(),
  planned: integer("planned").notNull(),
  /** Of the planned ones. */
  done: integer("done").notNull(),
  records: integer("records").notNull(),
}, (t) => [primaryKey({ columns: [t.userId, t.clientId, t.week] })]);

/** One page we made in a coach's Notion. Kept after a disconnect, so connecting again carries on with the same pages. */
export const notionPage = pgTable("notion_page", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: userRef(),
  what: text("what").$type<"client" | "workout" | "log" | "session">().notNull(),
  // No references here: a row has to outlive what it's about, so the page can be marked as ended.
  clientId: text("client_id").notNull(),
  /** The coach's routine and the client's copy of it. A workout page has at least one. */
  sourceId: uuid("source_id"),
  copyId: uuid("copy_id"),
  /** The finished workout a session page is about. */
  workoutId: uuid("workout_id"),
  rootId: text("root_id").notNull(),
  /** Null until Notion has confirmed it. */
  pageId: text("page_id"),
  url: text("url"),
  bot: text("bot").notNull(),
  name: text("name").notNull(),
  /** What was written last. Null means it has to be written. */
  hash: text("hash"),
  /** The coach asked to make sure it's still there. */
  check: boolean("check").notNull().default(false),
  ended: boolean("ended").notNull().default(false),
}, (t) => [index().on(t.userId, t.clientId), index().on(t.workoutId)]);
