CREATE TABLE "measurements" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"height" real,
	"chest" real,
	"waist" real,
	"hips" real,
	"foot" real,
	"section" text NOT NULL,
	"fit" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "measurements" ADD CONSTRAINT "measurements_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;