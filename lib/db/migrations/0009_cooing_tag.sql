CREATE TABLE "cve_changelog" (
	"id" serial PRIMARY KEY NOT NULL,
	"cve_id" text NOT NULL,
	"field" text NOT NULL,
	"old_value" text,
	"new_value" text,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cve_changelog" ADD CONSTRAINT "cve_changelog_cve_id_cves_cve_id_fk" FOREIGN KEY ("cve_id") REFERENCES "public"."cves"("cve_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cve_changelog_cve_id_idx" ON "cve_changelog" USING btree ("cve_id");--> statement-breakpoint
CREATE INDEX "cve_changelog_changed_at_idx" ON "cve_changelog" USING btree ("changed_at");