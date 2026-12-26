CREATE TABLE "intake" (
	"user_id" text PRIMARY KEY NOT NULL,
	"sex" text,
	"age" integer,
	"height_cm" double precision,
	"weight_kg" double precision,
	"activity" text,
	"goal" text,
	"share" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "intake" ADD CONSTRAINT "intake_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;