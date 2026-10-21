CREATE TYPE "public"."workout_kind" AS ENUM('program', 'free');--> statement-breakpoint
ALTER TABLE "set_logs" ADD COLUMN "session_exercise_id" uuid;--> statement-breakpoint
ALTER TABLE "set_logs" ADD COLUMN "position" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "set_logs" ADD COLUMN "rest_seconds" integer;--> statement-breakpoint
ALTER TABLE "workouts" ADD COLUMN "kind" "workout_kind" DEFAULT 'program' NOT NULL;--> statement-breakpoint
ALTER TABLE "set_logs" ADD CONSTRAINT "set_logs_session_exercise_id_session_exercises_id_fk" FOREIGN KEY ("session_exercise_id") REFERENCES "public"."session_exercises"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Sets logged before: their exercise's place is the position of its result in the workout.
UPDATE "set_logs" AS s
SET "position" = r.position
FROM (
	SELECT DISTINCT ON ("workout_id", "exercise_id") "workout_id", "exercise_id", "position"
	FROM "workout_exercise_results"
	ORDER BY "workout_id", "exercise_id", "position"
) AS r
WHERE r."workout_id" = s."workout_id" AND r."exercise_id" = s."exercise_id";
--> statement-breakpoint
-- And their slot: the first slot of the session done with that exercise or one of its alternatives.
UPDATE "set_logs" AS s
SET "session_exercise_id" = (
	SELECT se."id"
	FROM "session_exercises" AS se
	WHERE se."session_id" = w."session_id"
		AND (se."exercise_id" = s."exercise_id" OR s."exercise_id" = ANY (se."alternative_ids"))
	ORDER BY se."position"
	LIMIT 1
)
FROM "workouts" AS w
WHERE w."id" = s."workout_id" AND w."session_id" IS NOT NULL;
