ALTER TABLE "foods" ADD COLUMN "form" text;--> statement-breakpoint
ALTER TABLE "foods" ADD COLUMN "counterpart_id" uuid;--> statement-breakpoint
ALTER TABLE "foods" ADD CONSTRAINT "foods_counterpart_id_foods_id_fk" FOREIGN KEY ("counterpart_id") REFERENCES "public"."foods"("id") ON DELETE set null ON UPDATE no action;