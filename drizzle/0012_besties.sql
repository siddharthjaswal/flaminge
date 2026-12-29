ALTER TYPE "public"."friend_kind" ADD VALUE 'bestie';--> statement-breakpoint
CREATE TABLE "look_love" (
	"render_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "look_love_render_id_user_id_pk" PRIMARY KEY("render_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "together" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"occasion" text NOT NULL,
	"status" "render_status",
	"photo_id" uuid,
	"attempts" integer DEFAULT 0 NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "together_member" (
	"together_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"garment_ids" uuid[] DEFAULT '{}' NOT NULL,
	"ready_at" timestamp with time zone,
	CONSTRAINT "together_member_together_id_user_id_pk" PRIMARY KEY("together_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "render" ADD COLUMN "audience" text DEFAULT 'me' NOT NULL;--> statement-breakpoint
ALTER TABLE "look_love" ADD CONSTRAINT "look_love_render_id_render_id_fk" FOREIGN KEY ("render_id") REFERENCES "public"."render"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "look_love" ADD CONSTRAINT "look_love_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "together" ADD CONSTRAINT "together_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "together_member" ADD CONSTRAINT "together_member_together_id_together_id_fk" FOREIGN KEY ("together_id") REFERENCES "public"."together"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "together_member" ADD CONSTRAINT "together_member_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "together_user_idx" ON "together" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "together_member_user_idx" ON "together_member" USING btree ("user_id");