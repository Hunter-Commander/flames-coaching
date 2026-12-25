CREATE TABLE "body_weight" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"day" date NOT NULL,
	"weight" double precision NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exercise_note" (
	"user_id" text NOT NULL,
	"slug" text NOT NULL,
	"note" text NOT NULL,
	CONSTRAINT "exercise_note_user_id_slug_pk" PRIMARY KEY("user_id","slug")
);
--> statement-breakpoint
CREATE TABLE "program_run" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"program_id" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "workout" ADD COLUMN "run_id" uuid;--> statement-breakpoint
ALTER TABLE "workout" ADD COLUMN "program_week" integer;--> statement-breakpoint
ALTER TABLE "workout" ADD COLUMN "program_day" integer;--> statement-breakpoint
ALTER TABLE "workout_set" ADD COLUMN "kind" text DEFAULT 'work' NOT NULL;--> statement-breakpoint
ALTER TABLE "body_weight" ADD CONSTRAINT "body_weight_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exercise_note" ADD CONSTRAINT "exercise_note_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "program_run" ADD CONSTRAINT "program_run_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "one_weight_per_day" ON "body_weight" USING btree ("user_id","day");--> statement-breakpoint
CREATE INDEX "program_run_user_id_index" ON "program_run" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "one_active_program" ON "program_run" USING btree ("user_id") WHERE "program_run"."ended_at" is null;--> statement-breakpoint
ALTER TABLE "workout" ADD CONSTRAINT "workout_run_id_program_run_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."program_run"("id") ON DELETE set null ON UPDATE no action;