CREATE TYPE "public"."nutrition_activity" AS ENUM('sedentary', 'light', 'moderate', 'high', 'athlete');--> statement-breakpoint
CREATE TYPE "public"."nutrition_goal" AS ENUM('cut', 'maintain', 'bulk');--> statement-breakpoint
CREATE TABLE "nutrition_profiles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"sex" "sex" NOT NULL,
	"birth_date" date NOT NULL,
	"height_cm" real NOT NULL,
	"activity" "nutrition_activity" NOT NULL,
	"goal" "nutrition_goal" NOT NULL,
	"custom_targets" jsonb,
	"custom_weight_kg" real,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "nutrition_profiles" ADD CONSTRAINT "nutrition_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;