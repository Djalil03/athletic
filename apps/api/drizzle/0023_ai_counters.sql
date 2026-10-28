CREATE TABLE "ai_counters" (
	"key" text PRIMARY KEY NOT NULL,
	"count" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "ai_counters_created_idx" ON "ai_counters" USING btree ("created_at");