ALTER TABLE "food_target" ADD COLUMN "coach_id" text;--> statement-breakpoint
ALTER TABLE "food_target" ADD COLUMN "set_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "food_target" ADD CONSTRAINT "food_target_coach_id_user_id_fk" FOREIGN KEY ("coach_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "food_target_coach_id_index" ON "food_target" USING btree ("coach_id");