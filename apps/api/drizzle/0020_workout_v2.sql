CREATE TYPE "public"."set_kind" AS ENUM('working', 'warmup');--> statement-breakpoint
ALTER TABLE "set_logs" ADD COLUMN "kind" "set_kind" DEFAULT 'working' NOT NULL;--> statement-breakpoint
ALTER TABLE "workout_exercise_results" ADD COLUMN "is_pr" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "workouts" ADD COLUMN "duration_minutes" integer;