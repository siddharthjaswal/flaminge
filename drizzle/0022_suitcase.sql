CREATE TABLE "suitcase" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"looks" jsonb NOT NULL,
	"garment_ids" uuid[] NOT NULL,
	"packed" uuid[] DEFAULT '{}' NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "suitcase" ADD CONSTRAINT "suitcase_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;