import sanitizeHtml from "sanitize-html";
import { BROWSER_HEADERS } from "./browserHeaders";
import { assertPublicHttpUrl } from "@/lib/security/ssrfGuard";

export interface OpenGraphResult {
  title: string;
  siteName: string | null;
  description: string | null;
  author: string | null;
}

function stripTags(s: string): string {
  return sanitizeHtml(s, { allowedTags: [], allowedAttributes: {} }).trim();
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'");
}

function extractMeta(html: string, key: string, attr: "property" | "name"): string | null {
  // Matches either attribute order: <meta property="og:title" content="..."> or <meta content="..." property="og:title">
  const patterns = [
    new RegExp(`<meta[^>]+${attr}=["']${key}["'][^>]*content=["']([^"']*)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*${attr}=["']${key}["']`, "i"),
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) return decodeEntities(match[1]);
  }
  return null;
}

function extractTitleTag(html: string): string | null {
  const match = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  return match?.[1] ? decodeEntities(match[1]).trim() : null;
}

const MAX_FETCH_BYTES = 2_000_000;

/**
 * Fetches a URL and extracts OpenGraph metadata for manual writeup
 * submission. All extracted strings are HTML-tag-stripped before returning
 * — this is user-supplied-URL scraped content, treat it as untrusted.
 */
export async function fetchOpenGraphMetadata(url: string): Promise<OpenGraphResult> {
  await assertPublicHttpUrl(url);
  const parsed = new URL(url);

  const res = await fetch(url, {
    headers: BROWSER_HEADERS,
    redirect: "follow",
  });
  if (!res.ok) throw new Error(`Failed to fetch URL: ${res.status} ${res.statusText}`);

  const reader = res.body?.getReader();
  let html = "";
  if (reader) {
    const decoder = new TextDecoder();
    let bytes = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.length;
      html += decoder.decode(value, { stream: true });
      if (bytes > MAX_FETCH_BYTES) {
        await reader.cancel();
        break;
      }
    }
  } else {
    html = await res.text();
  }

  const ogTitle = extractMeta(html, "og:title", "property");
  const title = ogTitle || extractTitleTag(html) || parsed.hostname;

  const siteName = extractMeta(html, "og:site_name", "property") || parsed.hostname.replace(/^www\./, "");
  const description =
    extractMeta(html, "og:description", "property") || extractMeta(html, "description", "name");
  const author = extractMeta(html, "author", "name") || extractMeta(html, "article:author", "property");

  return {
    title: stripTags(title).slice(0, 300),
    siteName: siteName ? stripTags(siteName).slice(0, 120) : null,
    description: description ? stripTags(description).slice(0, 500) : null,
    author: author ? stripTags(author).slice(0, 120) : null,
  };
}
