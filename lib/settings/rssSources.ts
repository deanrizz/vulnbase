import { getSetting, setSetting } from "@/lib/db/repo/settings";
import type { RssSource, RssSourceType } from "./rssSources.types";
import { resolveFeedUrl } from "./rssSources.types";

export type { RssSource, RssSourceType } from "./rssSources.types";
export { resolveFeedUrl } from "./rssSources.types";

const SETTINGS_KEY = "rssSources";

function defaultSources(): RssSource[] {
  const urls = (process.env.RSS_FEED_URLS || "")
    .split(",")
    .map((u) => u.trim())
    .filter(Boolean);
  return urls.map((url, i) => ({ id: `env-${i}`, type: "blog" as const, value: url }));
}

export async function listRssSources(): Promise<RssSource[]> {
  const stored = await getSetting<RssSource[]>(SETTINGS_KEY);
  return stored ?? defaultSources();
}

export async function addRssSource(type: RssSourceType, value: string): Promise<RssSource[]> {
  const current = await listRssSources();
  const candidate: RssSource = { id: crypto.randomUUID(), type, value: value.trim() };

  // Compare resolved feed URLs, not raw type/value — a medium_tag "bug-bounty"
  // and a blog source pointed at https://medium.com/feed/tag/bug-bounty
  // are the same feed even though their stored fields differ.
  const resolvedNew = resolveFeedUrl(candidate);
  if (current.some((s) => resolveFeedUrl(s) === resolvedNew)) {
    throw new Error("This feed is already in your RSS sources.");
  }

  const next = [...current, candidate];
  await setSetting(SETTINGS_KEY, next);
  return next;
}

export async function removeRssSource(id: string): Promise<RssSource[]> {
  const current = await listRssSources();
  const next = current.filter((s) => s.id !== id);
  await setSetting(SETTINGS_KEY, next);
  return next;
}
