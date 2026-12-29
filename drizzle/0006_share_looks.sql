ALTER TABLE "render" ADD COLUMN "share_token" text;--> statement-breakpoint
ALTER TABLE "render" ADD CONSTRAINT "render_share_token_unique" UNIQUE("share_token");