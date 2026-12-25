CREATE TABLE "coaching" (
	"client_id" text PRIMARY KEY NOT NULL,
	"coach_id" text NOT NULL,
	"share_food" boolean DEFAULT false NOT NULL,
	"share_weight" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "plan" ADD COLUMN "coach_id" text;--> statement-breakpoint
ALTER TABLE "plan" ADD COLUMN "source_id" uuid;--> statement-breakpoint
ALTER TABLE "plan" ADD COLUMN "coach_note" text;--> statement-breakpoint
ALTER TABLE "plan" ADD COLUMN "sent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "social_profile" ADD COLUMN "coaching" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "social_profile" ADD COLUMN "clients_seen_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "coaching" ADD CONSTRAINT "coaching_client_id_user_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coaching" ADD CONSTRAINT "coaching_coach_id_user_id_fk" FOREIGN KEY ("coach_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "coaching_coach_id_index" ON "coaching" USING btree ("coach_id");--> statement-breakpoint
ALTER TABLE "plan" ADD CONSTRAINT "plan_coach_id_user_id_fk" FOREIGN KEY ("coach_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan" ADD CONSTRAINT "plan_source_id_plan_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."plan"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "plan_coach_id_index" ON "plan" USING btree ("coach_id");--> statement-breakpoint
CREATE UNIQUE INDEX "one_copy_per_client" ON "plan" USING btree ("user_id","source_id");