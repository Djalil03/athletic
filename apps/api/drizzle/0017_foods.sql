CREATE TYPE "public"."food_source" AS ENUM('athletic', 'off', 'user');--> statement-breakpoint
CREATE TYPE "public"."food_type" AS ENUM('product', 'dish');--> statement-breakpoint
CREATE TABLE "food_translations" (
	"food_id" uuid NOT NULL,
	"locale" "locale" NOT NULL,
	"name" text NOT NULL,
	"aliases" text[] DEFAULT '{}'::text[] NOT NULL,
	"status" "translation_status" DEFAULT 'reviewed' NOT NULL,
	CONSTRAINT "food_translations_food_id_locale_pk" PRIMARY KEY("food_id","locale")
);
--> statement-breakpoint
CREATE TABLE "foods" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text,
	"type" "food_type" NOT NULL,
	"source" "food_source" NOT NULL,
	"owner_id" uuid,
	"barcode" text,
	"brand" text,
	"kcal" real NOT NULL,
	"protein" real NOT NULL,
	"fat" real NOT NULL,
	"carbs" real NOT NULL,
	"measures" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"hidden" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "foods_slug_unique" UNIQUE("slug"),
	CONSTRAINT "foods_barcode_unique" UNIQUE("barcode")
);
--> statement-breakpoint
ALTER TABLE "food_translations" ADD CONSTRAINT "food_translations_food_id_foods_id_fk" FOREIGN KEY ("food_id") REFERENCES "public"."foods"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "foods" ADD CONSTRAINT "foods_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "food_translations_name_trgm" ON "food_translations" USING gin (exercise_search_text("name") gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "food_translations_aliases_trgm" ON "food_translations" USING gin (exercise_search_text("aliases") gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "foods_owner_idx" ON "foods" USING btree ("owner_id");