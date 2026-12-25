CREATE TABLE "exercise_unit" (
	"user_id" text NOT NULL,
	"slug" text NOT NULL,
	"unit" text NOT NULL,
	CONSTRAINT "exercise_unit_user_id_slug_pk" PRIMARY KEY("user_id","slug")
);
--> statement-breakpoint
ALTER TABLE "exercise_unit" ADD CONSTRAINT "exercise_unit_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;