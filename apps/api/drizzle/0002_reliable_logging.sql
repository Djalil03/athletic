-- Task 007: existing workouts get a random client id; new ones must bring theirs (no default).
ALTER TABLE "workouts" ADD COLUMN "client_id" uuid DEFAULT gen_random_uuid() NOT NULL;--> statement-breakpoint
ALTER TABLE "workouts" ALTER COLUMN "client_id" DROP DEFAULT;--> statement-breakpoint
CREATE UNIQUE INDEX "workouts_user_client_unique" ON "workouts" USING btree ("user_id","client_id");
