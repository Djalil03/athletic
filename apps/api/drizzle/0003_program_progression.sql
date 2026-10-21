-- Task 009: a progression method per variant. Every programme gets "none" for each variant;
-- streetlifting's strength variant gets the wave review (+2,5 / +5 kg). No default afterwards.
ALTER TABLE "programs" ADD COLUMN "progression" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
UPDATE "programs" SET "progression" = COALESCE(
  (SELECT jsonb_object_agg("v", '{"type":"none"}'::jsonb) FROM unnest("variants") AS "v"),
  '{}'::jsonb
);--> statement-breakpoint
UPDATE "programs"
SET "progression" = jsonb_set("progression", '{strength}', '{"type":"waveReview","increments":[2.5,5]}'::jsonb)
WHERE "slug" = 'streetlifting' AND 'strength' = ANY("variants");--> statement-breakpoint
ALTER TABLE "programs" ALTER COLUMN "progression" DROP DEFAULT;
