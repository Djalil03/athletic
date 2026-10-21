CREATE TABLE "session_skips" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_program_id" uuid NOT NULL,
	"block" integer NOT NULL,
	"week" integer NOT NULL,
	"session_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_programs" ADD COLUMN "week_started_on" date;--> statement-breakpoint
ALTER TABLE "session_skips" ADD CONSTRAINT "session_skips_user_program_id_user_programs_id_fk" FOREIGN KEY ("user_program_id") REFERENCES "public"."user_programs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_skips" ADD CONSTRAINT "session_skips_session_id_program_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."program_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "session_skips_unique" ON "session_skips" USING btree ("user_program_id","block","week","session_id");--> statement-breakpoint
-- Programmes already running: the week started with its first workout so far.
UPDATE "user_programs" AS up
SET "week_started_on" = w.first_on
FROM (
	SELECT "user_program_id", "block", "week", min("performed_on") AS first_on
	FROM "workouts"
	GROUP BY "user_program_id", "block", "week"
) AS w
WHERE w."user_program_id" = up."id"
	AND w."block" = up."current_block"
	AND w."week" = up."current_week";
