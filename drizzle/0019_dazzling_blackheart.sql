CREATE TABLE "user_photo" (
	"user_id" text PRIMARY KEY NOT NULL,
	"id" uuid NOT NULL,
	"data" "bytea",
	"type" text,
	"google" text,
	CONSTRAINT "user_photo_id_unique" UNIQUE("id")
);
--> statement-breakpoint
ALTER TABLE "user_photo" ADD CONSTRAINT "user_photo_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;