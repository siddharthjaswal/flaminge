CREATE TABLE "idea" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"ask" jsonb NOT NULL,
	"name" text NOT NULL,
	"why" text NOT NULL,
	"garment_ids" uuid[] NOT NULL,
	"saved" boolean DEFAULT false NOT NULL,
	"place" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "idea_ask" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"ask" jsonb NOT NULL,
	"missing" jsonb
);
--> statement-breakpoint
ALTER TABLE "idea" ADD CONSTRAINT "idea_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "idea_ask" ADD CONSTRAINT "idea_ask_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idea_user_idx" ON "idea" USING btree ("user_id","created_at" DESC NULLS LAST);