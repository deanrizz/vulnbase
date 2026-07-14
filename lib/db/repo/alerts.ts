import { db, schema } from "@/lib/db";
import { desc } from "drizzle-orm";

export async function getRecentAlerts(limit = 10) {
  return db.select().from(schema.alerts).orderBy(desc(schema.alerts.sentAt)).limit(limit);
}

export async function recordAlert(input: {
  cveId: string;
  watchlistId: number | null;
  product: string;
  severity: (typeof schema.severityEnum)[number];
  telegramMessageId: string | null;
}) {
  await db.insert(schema.alerts).values(input);
}
