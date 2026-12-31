CREATE TABLE "purchase" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"pack" text NOT NULL,
	"pictures" integer NOT NULL,
	"paise" integer NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"is_test" boolean NOT NULL,
	"link_id" text,
	"payment_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"paid_at" timestamp with time zone,
	"refunded_at" timestamp with time zone,
	CONSTRAINT "purchase_link_id_unique" UNIQUE("link_id"),
	CONSTRAINT "purchase_payment_id_unique" UNIQUE("payment_id")
);
--> statement-breakpoint
ALTER TABLE "picture_use" ADD COLUMN "bought" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "picture_use" ADD COLUMN "bought_used" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "render_tally" ADD COLUMN "bought" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "purchase" ADD CONSTRAINT "purchase_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "purchase_user_idx" ON "purchase" USING btree ("user_id","created_at");