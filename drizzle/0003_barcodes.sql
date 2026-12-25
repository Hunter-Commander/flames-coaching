ALTER TABLE "own_food" ADD COLUMN "barcode" text;--> statement-breakpoint
ALTER TABLE "own_food" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;