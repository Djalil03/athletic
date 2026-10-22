CREATE TYPE "public"."program_kind" AS ENUM('template', 'library', 'custom');--> statement-breakpoint
ALTER TYPE "public"."user_program_status" ADD VALUE 'library';--> statement-breakpoint
ALTER TABLE "programs" ALTER COLUMN "blocks" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "program_sessions" ADD COLUMN "source_session_id" uuid;--> statement-breakpoint
ALTER TABLE "programs" ADD COLUMN "kind" "program_kind" DEFAULT 'template' NOT NULL;--> statement-breakpoint
ALTER TABLE "program_sessions" ADD CONSTRAINT "program_sessions_source_session_id_program_sessions_id_fk" FOREIGN KEY ("source_session_id") REFERENCES "public"."program_sessions"("id") ON DELETE no action ON UPDATE no action;