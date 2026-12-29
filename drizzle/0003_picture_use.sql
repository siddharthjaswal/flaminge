CREATE TABLE "picture_use" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"n" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "picture_use" ADD CONSTRAINT "picture_use_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Counts what people already have: finished cut-outs, and try-ons made by AI.
INSERT INTO "picture_use" ("user_id", "n")
SELECT "user_id", count(*) FROM (
	SELECT "user_id" FROM "garment" WHERE "cutout_id" IS NOT NULL
	UNION ALL SELECT "user_id" FROM "body_photo" WHERE "cutout_id" IS NOT NULL
	UNION ALL SELECT "user_id" FROM "render" WHERE "photo_id" IS NOT NULL AND "provider" <> 'sample'
) AS "had" GROUP BY "user_id";
