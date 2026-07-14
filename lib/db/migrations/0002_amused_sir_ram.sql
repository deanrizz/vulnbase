CREATE TABLE "watchlist_matches" (
	"id" serial PRIMARY KEY NOT NULL,
	"watchlist_id" integer NOT NULL,
	"cve_id" text NOT NULL,
	"first_matched_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "watchlist_matches" ADD CONSTRAINT "watchlist_matches_watchlist_id_watchlist_id_fk" FOREIGN KEY ("watchlist_id") REFERENCES "public"."watchlist"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "watchlist_matches" ADD CONSTRAINT "watchlist_matches_cve_id_cves_cve_id_fk" FOREIGN KEY ("cve_id") REFERENCES "public"."cves"("cve_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "watchlist_matches_unique" ON "watchlist_matches" USING btree ("watchlist_id","cve_id");--> statement-breakpoint
CREATE INDEX "watchlist_matches_watchlist_id_idx" ON "watchlist_matches" USING btree ("watchlist_id");--> statement-breakpoint
CREATE INDEX "watchlist_matches_cve_id_idx" ON "watchlist_matches" USING btree ("cve_id");