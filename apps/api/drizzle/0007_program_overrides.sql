ALTER TABLE "set_logs" ADD COLUMN "added_slot_id" text;--> statement-breakpoint
ALTER TABLE "user_programs" ADD COLUMN "overrides" jsonb DEFAULT '{"slots":{},"added":[]}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "workouts" ADD COLUMN "planned_slots" jsonb;--> statement-breakpoint
-- The choice of an "of choice" slot made at the start is now an edit of the athlete's version.
UPDATE "user_programs"
SET "overrides" = jsonb_build_object(
	'slots', (SELECT jsonb_object_agg(c.key, jsonb_build_object('exerciseId', c.value)) FROM jsonb_each_text("choices") AS c),
	'added', '[]'::jsonb
)
WHERE "choices" <> '{}'::jsonb;
