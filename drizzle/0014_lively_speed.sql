CREATE TABLE "check_in" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"week" date NOT NULL,
	"day" date NOT NULL,
	"weight_kg" double precision NOT NULL,
	"energy" text NOT NULL,
	"sleep" text NOT NULL,
	"hunger" text NOT NULL,
	"note" text,
	"sent_to" text,
	"advice" jsonb NOT NULL,
	"decision" text,
	"reply" text,
	"answered_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "check_in_photo" (
	"check_in_id" uuid PRIMARY KEY NOT NULL,
	"jpeg" "bytea" NOT NULL
);
--> statement-breakpoint
ALTER TABLE "check_in" ADD CONSTRAINT "check_in_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "check_in" ADD CONSTRAINT "check_in_sent_to_user_id_fk" FOREIGN KEY ("sent_to") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "check_in_photo" ADD CONSTRAINT "check_in_photo_check_in_id_check_in_id_fk" FOREIGN KEY ("check_in_id") REFERENCES "public"."check_in"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "one_check_in_per_week" ON "check_in" USING btree ("user_id","week");--> statement-breakpoint
CREATE INDEX "check_in_sent_to_index" ON "check_in" USING btree ("sent_to");