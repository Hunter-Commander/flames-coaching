ALTER TABLE "plan_exercise" ADD COLUMN "linked" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "workout_set" ADD COLUMN "linked" boolean DEFAULT false NOT NULL;