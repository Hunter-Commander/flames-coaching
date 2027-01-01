CREATE TABLE "notion_week" (
	"user_id" text NOT NULL,
	"client_id" text NOT NULL,
	"week" date NOT NULL,
	"workouts" integer NOT NULL,
	"planned" integer NOT NULL,
	"done" integer NOT NULL,
	"records" integer NOT NULL,
	CONSTRAINT "notion_week_user_id_client_id_week_pk" PRIMARY KEY("user_id","client_id","week")
);
--> statement-breakpoint
ALTER TABLE "notion_link" ADD COLUMN "log_from" timestamp with time zone DEFAULT now() - interval '30 days';--> statement-breakpoint
ALTER TABLE "notion_link" ADD COLUMN "weekly" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "notion_page" ADD COLUMN "workout_id" uuid;--> statement-breakpoint
ALTER TABLE "notion_week" ADD CONSTRAINT "notion_week_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notion_week" ADD CONSTRAINT "notion_week_client_id_user_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notion_page_workout_id_index" ON "notion_page" USING btree ("workout_id");