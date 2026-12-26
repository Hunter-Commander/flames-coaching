CREATE TABLE "eating" (
	"user_id" text PRIMARY KEY NOT NULL,
	"diet" text NOT NULL,
	"avoid" text[] NOT NULL
);
--> statement-breakpoint
ALTER TABLE "eating" ADD CONSTRAINT "eating_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;