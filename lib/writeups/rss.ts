import Parser from "rss-parser";
import sanitizeHtml from "sanitize-html";
import { BROWSER_HEADERS } from "./browserHeaders";

const parser = new Parser({
  timeout: 15000,
  headers: BROWSER_HEADERS,
});

export interface RssImportItem {
  title: string;
  url: string;
  author: string | null;
  source: string;
  publishedDate: Date | null;
  excerpt: string | null;
}

function stripTags(s: string): string {
  return sanitizeHtml(s, { allowedTags: [], allowedAttributes: {} }).trim();
}

/** Fetches and normalizes items from a single RSS/Atom feed URL. All text fields are tag-stripped. */
export async function fetchRssFeedItems(feedUrl: string): Promise<RssImportItem[]> {
  const feed = await parser.parseURL(feedUrl);
  const sourceName = feed.title ? stripTags(feed.title) : new URL(feedUrl).hostname;

  return (feed.items ?? [])
    .filter((item) => Boolean(item.link))
    .map((item) => {
      const rawExcerpt = item.contentSnippet || item.summary || item.content || "";
      const rawAuthor = item.creator || item.author || "";
      return {
        title: item.title ? stripTags(item.title).slice(0, 300) : "Untitled",
        url: item.link as string,
        author: rawAuthor ? stripTags(rawAuthor).slice(0, 120) : null,
        source: sourceName.slice(0, 120),
        publishedDate: item.isoDate
          ? new Date(item.isoDate)
          : item.pubDate
            ? new Date(item.pubDate)
            : null,
        excerpt: rawExcerpt ? stripTags(rawExcerpt).slice(0, 500) : null,
      };
    });
}
