-- Existing integer ids can't be cast to uuid, and nothing references
-- writeups.id as a foreign key — clearing is safe and matches how this
-- table has been treated throughout development (freely re-importable
-- from RSS sources / re-submittable by URL).
TRUNCATE TABLE "writeups";--> statement-breakpoint
ALTER TABLE "writeups" ALTER COLUMN "id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "writeups" ALTER COLUMN "id" SET DATA TYPE uuid USING gen_random_uuid();--> statement-breakpoint
ALTER TABLE "writeups" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();