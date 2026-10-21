CREATE TYPE "public"."exercise_outcome" AS ENUM('complete', 'nearMiss', 'miss', 'firstSession');--> statement-breakpoint
CREATE TYPE "public"."one_rep_max_source" AS ENUM('initial', 'workout', 'manual');--> statement-breakpoint
CREATE TABLE "one_rep_max_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"exercise_id" uuid NOT NULL,
	"value" real NOT NULL,
	"source" "one_rep_max_source" NOT NULL,
	"workout_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workout_exercise_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workout_id" uuid NOT NULL,
	"exercise_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"outcome" "exercise_outcome" NOT NULL,
	"missed_reps" integer NOT NULL,
	"one_rep_max_before" real,
	"one_rep_max_after" real
);
--> statement-breakpoint
ALTER TABLE "one_rep_max_history" ADD CONSTRAINT "one_rep_max_history_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "one_rep_max_history" ADD CONSTRAINT "one_rep_max_history_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "one_rep_max_history" ADD CONSTRAINT "one_rep_max_history_workout_id_workouts_id_fk" FOREIGN KEY ("workout_id") REFERENCES "public"."workouts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_exercise_results" ADD CONSTRAINT "workout_exercise_results_workout_id_workouts_id_fk" FOREIGN KEY ("workout_id") REFERENCES "public"."workouts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_exercise_results" ADD CONSTRAINT "workout_exercise_results_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "one_rep_max_history_user_exercise_idx" ON "one_rep_max_history" USING btree ("user_id","exercise_id","created_at");--> statement-breakpoint
CREATE INDEX "workout_exercise_results_workout_idx" ON "workout_exercise_results" USING btree ("workout_id");--> statement-breakpoint
-- Task 003: the current 1RMs become the first points of the history.
INSERT INTO "one_rep_max_history" ("user_id", "exercise_id", "value", "source", "created_at")
SELECT "user_id", "exercise_id", "value", 'initial', "updated_at" FROM "one_rep_maxes";
