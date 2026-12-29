CREATE TABLE "look_view" (
	"user_id" uuid NOT NULL,
	"render_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"status" "render_status" DEFAULT 'running' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"attempts" integer DEFAULT 1 NOT NULL,
	"photo_ids" uuid[],
	CONSTRAINT "look_view_render_id_kind_pk" PRIMARY KEY("render_id","kind")
);
--> statement-breakpoint
ALTER TABLE "look_view" ADD CONSTRAINT "look_view_render_fk" FOREIGN KEY ("user_id","render_id") REFERENCES "public"."render"("user_id","id") ON DELETE cascade ON UPDATE no action;