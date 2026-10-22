CREATE TYPE "public"."program_goal" AS ENUM('mass', 'strength', 'fitness', 'sport');--> statement-breakpoint
CREATE TYPE "public"."program_level" AS ENUM('novice', 'intermediate', 'advanced');--> statement-breakpoint
ALTER TABLE "program_translations" ADD COLUMN "fits_if" text;--> statement-breakpoint
ALTER TABLE "programs" ADD COLUMN "goal" "program_goal";--> statement-breakpoint
ALTER TABLE "programs" ADD COLUMN "level" "program_level";--> statement-breakpoint
ALTER TABLE "programs" ADD COLUMN "days_per_week" integer[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "programs" ADD COLUMN "session_minutes" integer;--> statement-breakpoint
ALTER TABLE "programs" ADD COLUMN "equipment" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "programs" ADD COLUMN "published" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- The author's programme is in the catalogue from the start (task 033).
UPDATE "programs" SET "goal" = 'sport', "level" = 'intermediate', "days_per_week" = '{5}', "session_minutes" = 75, "published" = true WHERE "slug" = 'streetlifting';
