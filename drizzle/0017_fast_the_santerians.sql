CREATE TABLE "notion_link" (
	"user_id" text PRIMARY KEY NOT NULL,
	"secret" text NOT NULL,
	"bot" text NOT NULL,
	"workspace" text,
	"time_zone" text NOT NULL,
	"root_id" text,
	"root_url" text,
	"root_title" text,
	"problem" text,
	"wanted" integer DEFAULT 0 NOT NULL,
	"locked_until" timestamp with time zone,
	"synced_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "notion_page" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"what" text NOT NULL,
	"client_id" text NOT NULL,
	"source_id" uuid,
	"copy_id" uuid,
	"root_id" text NOT NULL,
	"page_id" text,
	"url" text,
	"bot" text NOT NULL,
	"name" text NOT NULL,
	"hash" text,
	"check" boolean DEFAULT false NOT NULL,
	"ended" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE "notion_link" ADD CONSTRAINT "notion_link_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notion_page" ADD CONSTRAINT "notion_page_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notion_page_user_id_client_id_index" ON "notion_page" USING btree ("user_id","client_id");