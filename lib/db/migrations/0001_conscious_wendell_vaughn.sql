ALTER TABLE "cves" ALTER COLUMN "cvss_version" SET DATA TYPE real;--> statement-breakpoint
ALTER TABLE "cves" ADD COLUMN "affected_products" jsonb DEFAULT '[]'::jsonb NOT NULL;