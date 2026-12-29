ALTER TABLE "body_photo" ADD COLUMN "cutout_id" uuid;--> statement-breakpoint
ALTER TABLE "body_photo" ADD COLUMN "cutout_status" "render_status";--> statement-breakpoint
ALTER TABLE "body_photo" ADD COLUMN "cutout_started_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "body_photo" ADD COLUMN "cutout_attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "garment" ADD COLUMN "cutout_id" uuid;--> statement-breakpoint
ALTER TABLE "garment" ADD COLUMN "cutout_status" "render_status";--> statement-breakpoint
ALTER TABLE "garment" ADD COLUMN "cutout_started_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "garment" ADD COLUMN "cutout_attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "garment" ADD COLUMN "colour" text;--> statement-breakpoint
ALTER TABLE "garment" ADD COLUMN "brand" text;--> statement-breakpoint
ALTER TABLE "garment" ADD COLUMN "size" text;--> statement-breakpoint
ALTER TABLE "render" ADD COLUMN "is_cutout" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "render_tally" ADD COLUMN "reads" integer DEFAULT 0 NOT NULL;