CREATE TYPE "public"."friend_kind" AS ENUM('partner', 'friend');--> statement-breakpoint
CREATE TABLE "friend_invite" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" "friend_kind" NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "friendship" (
	"user_id" uuid NOT NULL,
	"friend_id" uuid NOT NULL,
	"kind" "friend_kind" NOT NULL,
	"since" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "friendship_user_id_friend_id_pk" PRIMARY KEY("user_id","friend_id"),
	CONSTRAINT "friendship_not_self" CHECK ("friendship"."user_id" <> "friendship"."friend_id")
);
--> statement-breakpoint
CREATE TABLE "suggestion" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"shops_for" text NOT NULL,
	"items" jsonb NOT NULL,
	"based_on" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "garment" ADD COLUMN "wished" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "garment" ADD COLUMN "price" text;--> statement-breakpoint
ALTER TABLE "friend_invite" ADD CONSTRAINT "friend_invite_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "friendship" ADD CONSTRAINT "friendship_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "friendship" ADD CONSTRAINT "friendship_friend_id_user_id_fk" FOREIGN KEY ("friend_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "suggestion" ADD CONSTRAINT "suggestion_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "friend_invite_user_idx" ON "friend_invite" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "friendship_friend_idx" ON "friendship" USING btree ("friend_id");