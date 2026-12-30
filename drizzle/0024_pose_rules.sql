ALTER TABLE "look_view" ADD COLUMN "poses" text[];--> statement-breakpoint
ALTER TABLE "look_view" ADD COLUMN "on_us" boolean DEFAULT false NOT NULL;