CREATE TYPE "public"."review_decided_by" AS ENUM('user', 'auto');--> statement-breakpoint
ALTER TYPE "public"."one_rep_max_source" ADD VALUE 'review';--> statement-breakpoint
CREATE TABLE "cycle_reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_program_id" uuid NOT NULL,
	"block" integer NOT NULL,
	"exercise_id" uuid NOT NULL,
	"session_exercise_id" uuid,
	"facts" jsonb NOT NULL,
	"recommended" real NOT NULL,
	"reason" text NOT NULL,
	"options" jsonb NOT NULL,
	"chosen" real,
	"decided_by" "review_decided_by",
	"one_rep_max_before" real,
	"one_rep_max_after" real,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "one_rep_max_history" ADD COLUMN "review_id" uuid;--> statement-breakpoint
ALTER TABLE "cycle_reviews" ADD CONSTRAINT "cycle_reviews_user_program_id_user_programs_id_fk" FOREIGN KEY ("user_program_id") REFERENCES "public"."user_programs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cycle_reviews" ADD CONSTRAINT "cycle_reviews_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cycle_reviews" ADD CONSTRAINT "cycle_reviews_session_exercise_id_session_exercises_id_fk" FOREIGN KEY ("session_exercise_id") REFERENCES "public"."session_exercises"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cycle_reviews_unique" ON "cycle_reviews" USING btree ("user_program_id","block","exercise_id");--> statement-breakpoint
ALTER TABLE "one_rep_max_history" ADD CONSTRAINT "one_rep_max_history_review_id_cycle_reviews_id_fk" FOREIGN KEY ("review_id") REFERENCES "public"."cycle_reviews"("id") ON DELETE set null ON UPDATE no action;