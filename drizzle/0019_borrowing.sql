CREATE TABLE "loan" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"garment_id" uuid NOT NULL,
	"borrower_id" uuid NOT NULL,
	"copy_id" uuid NOT NULL,
	"asked_at" timestamp with time zone,
	"lent_at" timestamp with time zone,
	"until" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "loan_once_key" UNIQUE("garment_id","borrower_id")
);
--> statement-breakpoint
ALTER TABLE "garment" ADD COLUMN "lent_by" uuid;--> statement-breakpoint
ALTER TABLE "loan" ADD CONSTRAINT "loan_garment_id_garment_id_fk" FOREIGN KEY ("garment_id") REFERENCES "public"."garment"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loan" ADD CONSTRAINT "loan_borrower_id_user_id_fk" FOREIGN KEY ("borrower_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loan" ADD CONSTRAINT "loan_copy_id_garment_id_fk" FOREIGN KEY ("copy_id") REFERENCES "public"."garment"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "loan_out_key" ON "loan" USING btree ("garment_id") WHERE "loan"."lent_at" is not null;--> statement-breakpoint
CREATE INDEX "loan_borrower_idx" ON "loan" USING btree ("borrower_id");--> statement-breakpoint
CREATE INDEX "loan_copy_idx" ON "loan" USING btree ("copy_id");--> statement-breakpoint
ALTER TABLE "garment" ADD CONSTRAINT "garment_lent_by_user_id_fk" FOREIGN KEY ("lent_by") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;