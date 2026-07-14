/** Pure types/constants only — no server-only imports, so client components can import this safely. */

export type RssSourceType = "medium_tag" | "blog";

export interface RssSource {
  id: string;
  type: RssSourceType;
  value: string; // medium_tag: the tag name (e.g. "bug-bounty"); blog: a full feed URL
}

export function resolveFeedUrl(source: RssSource): string {
  return source.type === "medium_tag"
    ? `https://medium.com/feed/tag/${encodeURIComponent(source.value)}`
    : source.value;
}
