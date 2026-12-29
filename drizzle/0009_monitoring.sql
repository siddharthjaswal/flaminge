CREATE TABLE "ai_call" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"what" text NOT NULL,
	"ok" boolean NOT NULL,
	"ms" integer NOT NULL,
	"cost" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "problem" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"place" text NOT NULL,
	"message" text NOT NULL,
	"user_id" uuid
);
--> statement-breakpoint
CREATE TABLE "visit" (
	"user_id" uuid NOT NULL,
	"day" date NOT NULL,
	CONSTRAINT "visit_user_id_day_pk" PRIMARY KEY("user_id","day")
);
--> statement-breakpoint
ALTER TABLE "problem" ADD CONSTRAINT "problem_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visit" ADD CONSTRAINT "visit_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_call_at_idx" ON "ai_call" USING btree ("at");--> statement-breakpoint
CREATE INDEX "problem_at_idx" ON "problem" USING btree ("at");