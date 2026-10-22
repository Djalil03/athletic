CREATE TYPE "public"."load_suggestion" AS ENUM('increase', 'hold', 'rollback');--> statement-breakpoint
CREATE TABLE "user_slot_loads" (
	"user_program_id" uuid NOT NULL,
	"slot_id" uuid NOT NULL,
	"exercise_id" uuid NOT NULL,
	"load" real NOT NULL,
	"failures_in_row" integer DEFAULT 0 NOT NULL,
	"pending_rollback" real,
	"workout_id" uuid,
	"previous" jsonb,
	"rule" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_slot_loads_user_program_id_slot_id_pk" PRIMARY KEY("user_program_id","slot_id")
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "dumbbell_step" real DEFAULT 2 NOT NULL;--> statement-breakpoint
ALTER TABLE "workout_exercise_results" ADD COLUMN "next_load" real;--> statement-breakpoint
ALTER TABLE "workout_exercise_results" ADD COLUMN "suggestion" "load_suggestion";--> statement-breakpoint
ALTER TABLE "user_slot_loads" ADD CONSTRAINT "user_slot_loads_user_program_id_user_programs_id_fk" FOREIGN KEY ("user_program_id") REFERENCES "public"."user_programs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_slot_loads" ADD CONSTRAINT "user_slot_loads_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_slot_loads" ADD CONSTRAINT "user_slot_loads_workout_id_workouts_id_fk" FOREIGN KEY ("workout_id") REFERENCES "public"."workouts"("id") ON DELETE set null ON UPDATE no action;