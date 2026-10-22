-- Search with typos (task 023): trigrams over names and aliases, case and ё / е folded.
-- The index expressions need IMMUTABLE functions; array_to_string itself is only STABLE.
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE OR REPLACE FUNCTION exercise_search_text(value text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE
  AS $$ SELECT translate(lower(value), 'ё', 'е') $$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION exercise_search_text(value text[]) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE
  AS $$ SELECT translate(lower(array_to_string(value, ' ')), 'ё', 'е') $$;--> statement-breakpoint
CREATE TYPE "public"."exercise_category" AS ENUM('strength', 'powerlifting', 'olympic', 'strongman', 'plyometrics', 'stretching', 'cardio');--> statement-breakpoint
CREATE TYPE "public"."exercise_force" AS ENUM('push', 'pull', 'static');--> statement-breakpoint
CREATE TYPE "public"."exercise_level" AS ENUM('beginner', 'intermediate', 'expert');--> statement-breakpoint
CREATE TYPE "public"."exercise_mechanic" AS ENUM('compound', 'isolation');--> statement-breakpoint
CREATE TYPE "public"."exercise_source" AS ENUM('athletic', 'free-exercise-db', 'user');--> statement-breakpoint
CREATE TYPE "public"."translation_status" AS ENUM('machine', 'reviewed');--> statement-breakpoint
ALTER TABLE "exercise_translations" ADD COLUMN "aliases" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "exercise_translations" ADD COLUMN "status" "translation_status" DEFAULT 'reviewed' NOT NULL;--> statement-breakpoint
ALTER TABLE "exercises" ADD COLUMN "category" "exercise_category" DEFAULT 'strength' NOT NULL;--> statement-breakpoint
ALTER TABLE "exercises" ADD COLUMN "level" "exercise_level";--> statement-breakpoint
ALTER TABLE "exercises" ADD COLUMN "mechanic" "exercise_mechanic";--> statement-breakpoint
ALTER TABLE "exercises" ADD COLUMN "force" "exercise_force";--> statement-breakpoint
ALTER TABLE "exercises" ADD COLUMN "images" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "exercises" ADD COLUMN "source" "exercise_source" DEFAULT 'athletic' NOT NULL;--> statement-breakpoint
ALTER TABLE "exercises" ADD COLUMN "source_ref" text;--> statement-breakpoint
ALTER TABLE "exercises" ADD COLUMN "hidden" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "gym_equipment" text[];--> statement-breakpoint
CREATE INDEX "exercise_translations_name_trgm" ON "exercise_translations" USING gin (exercise_search_text("name") gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "exercise_translations_aliases_trgm" ON "exercise_translations" USING gin (exercise_search_text("aliases") gin_trgm_ops);--> statement-breakpoint
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_sourceRef_unique" UNIQUE("source_ref");--> statement-breakpoint
-- Exercises users made themselves (none yet in the catalogue UI) are theirs, not ours.
UPDATE "exercises" SET "source" = 'user' WHERE "owner_id" IS NOT NULL;