CREATE TABLE "alerts" (
	"id" serial PRIMARY KEY NOT NULL,
	"cve_id" text NOT NULL,
	"watchlist_id" integer,
	"product" text NOT NULL,
	"severity" text NOT NULL,
	"telegram_message_id" text,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cve_references" (
	"id" serial PRIMARY KEY NOT NULL,
	"cve_id" text NOT NULL,
	"url" text NOT NULL,
	"source" text,
	"is_poc" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cves" (
	"cve_id" text PRIMARY KEY NOT NULL,
	"summary" text,
	"cvss" real,
	"cvss_version" integer,
	"cvss_v2" real,
	"cvss_v3" real,
	"cvss_v4" real,
	"cvss_vector" text,
	"epss" real,
	"ranking_epss" real,
	"kev" boolean DEFAULT false NOT NULL,
	"ransomware_campaign" text,
	"propose_action" text,
	"cpes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"published_time" timestamp with time zone,
	"severity" text DEFAULT 'info' NOT NULL,
	"priority" text DEFAULT 'LOW' NOT NULL,
	"has_poc" boolean DEFAULT false NOT NULL,
	"cwe" jsonb,
	"cwe_enriched_at" timestamp with time zone,
	"synced_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sync_state" (
	"key" text PRIMARY KEY NOT NULL,
	"last_synced_at" timestamp with time zone,
	"last_range_start" timestamp with time zone,
	"last_range_end" timestamp with time zone,
	"status" text,
	"last_error" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "watchlist" (
	"id" serial PRIMARY KEY NOT NULL,
	"product" text NOT NULL,
	"version" text,
	"cpe23" text NOT NULL,
	"alert_enabled" boolean DEFAULT true NOT NULL,
	"last_checked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "writeups" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"source" text,
	"author" text,
	"url" text NOT NULL,
	"published_date" timestamp with time zone,
	"excerpt" text,
	"tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"origin" text DEFAULT 'manually_curated' NOT NULL,
	"content_blocks" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"favicon_initial" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_cve_id_cves_cve_id_fk" FOREIGN KEY ("cve_id") REFERENCES "public"."cves"("cve_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_watchlist_id_watchlist_id_fk" FOREIGN KEY ("watchlist_id") REFERENCES "public"."watchlist"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cve_references" ADD CONSTRAINT "cve_references_cve_id_cves_cve_id_fk" FOREIGN KEY ("cve_id") REFERENCES "public"."cves"("cve_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "alerts_cve_id_idx" ON "alerts" USING btree ("cve_id");--> statement-breakpoint
CREATE INDEX "cve_references_cve_id_idx" ON "cve_references" USING btree ("cve_id");--> statement-breakpoint
CREATE INDEX "cves_severity_idx" ON "cves" USING btree ("severity");--> statement-breakpoint
CREATE INDEX "cves_kev_idx" ON "cves" USING btree ("kev");--> statement-breakpoint
CREATE INDEX "cves_has_poc_idx" ON "cves" USING btree ("has_poc");--> statement-breakpoint
CREATE INDEX "cves_published_time_idx" ON "cves" USING btree ("published_time");--> statement-breakpoint
CREATE INDEX "cves_epss_idx" ON "cves" USING btree ("epss");--> statement-breakpoint
CREATE INDEX "writeups_origin_idx" ON "writeups" USING btree ("origin");