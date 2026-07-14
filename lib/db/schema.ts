import {
  pgTable,
  text,
  serial,
  integer,
  real,
  boolean,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const severityEnum = ["critical", "high", "medium", "low", "info"] as const;
export type Severity = (typeof severityEnum)[number];

export const priorityEnum = ["CRITICAL", "HIGH", "MEDIUM", "LOW"] as const;
export type Priority = (typeof priorityEnum)[number];

export const writeupOriginEnum = ["auto_imported", "manually_curated"] as const;
export type WriteupOrigin = (typeof writeupOriginEnum)[number];

// Which tier of lib/writeups/extractContent.ts succeeded for this writeup's
// contentBlocks — surfaced in the UI so it's clear how complete/reliable a
// given writeup's inline images are likely to be. "none" = extraction never
// ran or failed outright (manually curated writeup with only an excerpt).
export const contentSourceEnum = ["freedium", "browser", "fetch", "none"] as const;
export type ContentSource = (typeof contentSourceEnum)[number];

export const contentBlockTypeEnum = ["heading", "paragraph", "list", "code", "image"] as const;
export type ContentBlockType = (typeof contentBlockTypeEnum)[number];

// `text` / list `items` carry lightweight inline markup — **bold**, _italic_,
// `inline code` — parsed by components/ContentBlocks.tsx's InlineText, not
// raw HTML (never dangerouslySetInnerHTML'd; this is scraped third-party
// content).
// code `tokens` — an optional parallel breakdown of `code` into colored runs
// (lifted from the source's own syntax highlighter, e.g. Shiki via Freedium),
// rendered as plain React spans with a validated `color` value. Not HTML for
// the same reason as the inline markup above.
export type ContentBlock =
  | { type: "heading"; level: 1 | 2 | 3; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "code"; language: string; code: string; tokens?: { text: string; color?: string }[] }
  | { type: "image"; caption: string; url?: string };

/** A CPE match plus NVD's affected-version bounds (when the CPE's own version segment is wildcarded). */
export interface CpeRange {
  criteria: string;
  versionStartIncluding: string | null;
  versionStartExcluding: string | null;
  versionEndIncluding: string | null;
  versionEndExcluding: string | null;
}

/**
 * Global CVE feed — every CVE ingested from CVEDB, unfiltered.
 */
export const cves = pgTable(
  "cves",
  {
    cveId: text("cve_id").primaryKey(),
    summary: text("summary"),

    cvss: real("cvss"),
    // Scoring version, e.g. 3.1 or 4.0 — not always a whole number, hence `real`.
    cvssVersion: real("cvss_version"),
    cvssV2: real("cvss_v2"),
    cvssV3: real("cvss_v3"),
    cvssV4: real("cvss_v4"),
    // Not present on CVEDB; lazily enriched from NVD `metrics[].cvssData.vectorString`.
    cvssVector: text("cvss_vector"),

    epss: real("epss"),
    rankingEpss: real("ranking_epss"),

    kev: boolean("kev").notNull().default(false),
    ransomwareCampaign: text("ransomware_campaign"),
    proposeAction: text("propose_action"),

    // Often empty on bulk list responses (CVEDB only reliably returns this on
    // single-CVE detail); watchlist matching queries `/cves?cpe23=...`
    // directly rather than relying on this being populated.
    cpes: jsonb("cpes").$type<string[]>().notNull().default([]),
    // CPE matches + NVD's versionStart/End bounds — the actual affected
    // range, since a CPE's own version segment is often just "*".
    cpeRanges: jsonb("cpe_ranges").$type<CpeRange[]>().notNull().default([]),
    // Best-effort display list derived from cpes / euvd.products / vendor+product.
    affectedProducts: jsonb("affected_products").$type<string[]>().notNull().default([]),
    publishedTime: timestamp("published_time", { withTimezone: true }),

    // Computed fields
    severity: text("severity", { enum: severityEnum }).notNull().default("info"),
    priority: text("priority", { enum: priorityEnum }).notNull().default("LOW"),
    hasPoc: boolean("has_poc").notNull().default(false),

    // Lazily enriched from NVD (nullable — populated on first detail view)
    cwe: jsonb("cwe").$type<string[]>(),
    cweEnrichedAt: timestamp("cwe_enriched_at", { withTimezone: true }),

    syncedAt: timestamp("synced_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("cves_severity_idx").on(table.severity),
    index("cves_kev_idx").on(table.kev),
    index("cves_has_poc_idx").on(table.hasPoc),
    index("cves_published_time_idx").on(table.publishedTime),
    index("cves_epss_idx").on(table.epss),
  ],
);

/**
 * Extracted references per CVE, flagged for likely PoC/exploit sources
 * (github.com, exploit-db.com, packetstormsecurity, gists, ...).
 */
export const cveReferences = pgTable(
  "cve_references",
  {
    id: serial("id").primaryKey(),
    cveId: text("cve_id")
      .notNull()
      .references(() => cves.cveId, { onDelete: "cascade" }),
    url: text("url").notNull(),
    source: text("source"), // github | exploit-db | packetstorm | gist | other
    isPoc: boolean("is_poc").notNull().default(false),
    // NVD's own reference tags (e.g. "Exploit", "Patch", "Vendor Advisory",
    // "Issue Tracking") — populated on NVD enrichment, empty for
    // CVEDB-only references that haven't been enriched yet.
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
  },
  (table) => [
    index("cve_references_cve_id_idx").on(table.cveId),
    uniqueIndex("cve_references_cve_id_url_unique").on(table.cveId, table.url),
  ],
);

export const cveChangeFieldEnum = ["cvss", "kev", "poc"] as const;
export type CveChangeField = (typeof cveChangeFieldEnum)[number];

/**
 * Field-level change history for a CVE — written whenever an incremental
 * sync sees a tracked field (CVSS/severity, KEV status, PoC availability)
 * differ from what's already stored. Lets the CVE detail page show how the
 * record has evolved since it was first published, not just its latest
 * snapshot.
 */
export const cveChangelog = pgTable(
  "cve_changelog",
  {
    id: serial("id").primaryKey(),
    cveId: text("cve_id")
      .notNull()
      .references(() => cves.cveId, { onDelete: "cascade" }),
    field: text("field", { enum: cveChangeFieldEnum }).notNull(),
    oldValue: text("old_value"),
    newValue: text("new_value"),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("cve_changelog_cve_id_idx").on(table.cveId),
    index("cve_changelog_changed_at_idx").on(table.changedAt),
  ],
);

/**
 * Bug bounty writeup knowledge base entries.
 */
export const writeups = pgTable(
  "writeups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    source: text("source"), // publication/site name
    author: text("author"),
    url: text("url").notNull(),
    publishedDate: timestamp("published_date", { withTimezone: true }),
    excerpt: text("excerpt"),
    tags: jsonb("tags").$type<string[]>().notNull().default([]), // vuln classes
    origin: text("origin", { enum: writeupOriginEnum }).notNull().default("manually_curated"),
    contentBlocks: jsonb("content_blocks").$type<ContentBlock[]>().notNull().default([]),
    contentSource: text("content_source", { enum: contentSourceEnum }).notNull().default("none"),
    faviconInitial: text("favicon_initial"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("writeups_origin_idx").on(table.origin), uniqueIndex("writeups_url_unique").on(table.url)],
);

/**
 * Personal tech stack watchlist — drives "My Stack" / Tracked CVEs matching.
 */
export const watchlist = pgTable("watchlist", {
  id: serial("id").primaryKey(),
  product: text("product").notNull(),
  version: text("version"),
  cpe23: text("cpe23").notNull(),
  alertEnabled: boolean("alert_enabled").notNull().default(true),
  lastCheckedAt: timestamp("last_checked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Records which CVEs match which watchlist entries (via CPE 2.3), i.e. the
 * "My Stack" / Tracked CVEs join. Drives the per-asset CVE count badge, the
 * Tracked CVEs "Matched Asset" chip, and new-match detection for alerting.
 */
export const watchlistMatches = pgTable(
  "watchlist_matches",
  {
    id: serial("id").primaryKey(),
    watchlistId: integer("watchlist_id")
      .notNull()
      .references(() => watchlist.id, { onDelete: "cascade" }),
    cveId: text("cve_id")
      .notNull()
      .references(() => cves.cveId, { onDelete: "cascade" }),
    firstMatchedAt: timestamp("first_matched_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("watchlist_matches_unique").on(table.watchlistId, table.cveId),
    index("watchlist_matches_watchlist_id_idx").on(table.watchlistId),
    index("watchlist_matches_cve_id_idx").on(table.cveId),
  ],
);

/**
 * History of alerts actually pushed to Telegram.
 */
export const alerts = pgTable(
  "alerts",
  {
    id: serial("id").primaryKey(),
    cveId: text("cve_id")
      .notNull()
      .references(() => cves.cveId, { onDelete: "cascade" }),
    watchlistId: integer("watchlist_id").references(() => watchlist.id, {
      onDelete: "set null",
    }),
    product: text("product").notNull(),
    severity: text("severity", { enum: severityEnum }).notNull(),
    telegramMessageId: text("telegram_message_id"),
    sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("alerts_cve_id_idx").on(table.cveId)],
);

/**
 * Tracks last-successful-sync watermark per sync job, for incremental sync.
 */
export const syncState = pgTable("sync_state", {
  key: text("key").primaryKey(), // e.g. "cve_incremental_sync", "cve_backfill"
  lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
  lastRangeStart: timestamp("last_range_start", { withTimezone: true }),
  lastRangeEnd: timestamp("last_range_end", { withTimezone: true }),
  status: text("status"), // idle | running | error
  lastError: text("last_error"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Runtime-editable app configuration (Telegram credentials, RSS sources,
 * scrape schedule, ...) — settable from the Settings screen without
 * restarting the process. Falls back to `.env` values when a key is unset,
 * so an env-only deployment still works with no Settings UI interaction.
 */
export const appSettings = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const userRoleEnum = ["admin", "viewer"] as const;
export type UserRole = (typeof userRoleEnum)[number];

/**
 * Accounts for this instance. No self-signup — admins create accounts from
 * Settings → Users. "admin" sees every tab; "viewer" is limited to Feed CVE,
 * Writeups, and Tracked CVEs (enforced in middleware.ts, not just hidden nav
 * links).
 */
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: userRoleEnum }).notNull().default("viewer"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
