CREATE TABLE "workout_records" (
	"workout_id" uuid NOT NULL,
	"exercise_id" uuid NOT NULL,
	"one_rep_max" real NOT NULL,
	CONSTRAINT "workout_records_workout_id_exercise_id_pk" PRIMARY KEY("workout_id","exercise_id")
);
--> statement-breakpoint
ALTER TABLE "workout_records" ADD CONSTRAINT "workout_records_workout_id_workouts_id_fk" FOREIGN KEY ("workout_id") REFERENCES "public"."workouts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_records" ADD CONSTRAINT "workout_records_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- The records so far (task 058): the best working set of the exercise in that workout, its
-- estimate as in core strength.ts (Epley, Brzycki, Lombardi averaged; 1 rep = the load), to 0.1 kg.
INSERT INTO "workout_records" ("workout_id", "exercise_id", "one_rep_max")
SELECT r."workout_id", r."exercise_id", round(max(CASE WHEN s."reps" = 1 THEN s."total_load"
  ELSE s."total_load" * ((1 + s."reps" / 30.0) + 36.0 / (37 - s."reps") + power(s."reps", 0.1)) / 3
  END)::numeric, 1)::real
FROM "workout_exercise_results" r
JOIN "set_logs" s ON s."workout_id" = r."workout_id" AND s."exercise_id" = r."exercise_id"
  AND s."kind" = 'working' AND s."reps" BETWEEN 1 AND 20 AND s."total_load" > 0
WHERE r."is_pr"
GROUP BY r."workout_id", r."exercise_id";--> statement-breakpoint
ALTER TABLE "workout_exercise_results" DROP COLUMN "is_pr";