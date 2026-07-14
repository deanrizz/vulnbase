import { JSDOM } from "jsdom";
import { Readability } from "@mozilla/readability";
import sanitizeHtml from "sanitize-html";
import type { ContentBlock, ContentSource } from "@/lib/db/schema";
import { renderPage } from "./browser";
import { BROWSER_HEADERS } from "./browserHeaders";
import { assertPublicHttpUrl, UnsafeUrlError } from "@/lib/security/ssrfGuard";

export interface ExtractResult {
  blocks: ContentBlock[];
  source: ContentSource;
}

const FETCH_TIMEOUT_MS = 15_000;

// Medium's own client-side error boundary — seen when the page is hit too
// frequently (repeated requests to the same URL in a short window) or under
// other transient conditions. Treated as a failed render, not real content.
const ERROR_PAGE_MARKER = "Apologies, but something went wrong";

// Medium's real "page not found" page — served for deleted/never-existed
// posts. Often comes back as a real HTTP 200 (client-side routed), so the
// status check in browser.ts/fetchWithTimeout doesn't always catch it;
// Readability also can't tell it apart from a real short article since it's
// genuine semantic HTML (a heading, a paragraph, a link). Caught by content
// instead, same as the error boundary above.
const NOT_FOUND_MARKER = "Out of nothing, something.";

function isFailedPage(html: string): boolean {
  return html.includes(ERROR_PAGE_MARKER) || html.includes(NOT_FOUND_MARKER);
}

function stripTags(s: string): string {
  return sanitizeHtml(s, { allowedTags: [], allowedAttributes: {} }).trim();
}

async function fetchWithTimeout(url: string, timeoutMs = FETCH_TIMEOUT_MS): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: BROWSER_HEADERS, redirect: "follow", signal: controller.signal });
    if (!res.ok) throw new Error(`Failed to fetch: ${res.status} ${res.statusText}`);
    return await res.text();
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * freedium-mirror.cfd is a third-party proxy purpose-built for reading
 * Medium content past its own rate limits/paywall — it does the fetching
 * server-side with infrastructure that survives what a single fetch or
 * headless browser here doesn't, and importantly re-serves inline images
 * through its own domain with real, resolvable <img src>.
 *
 * This sends the writeup's URL (never anything sensitive — these are public
 * blog posts) to a third party outside our control. Called only for Medium
 * URLs (see isMediumUrl in extractArticleContent) — if it fails there's no
 * fallback, since neither a headless browser nor a plain fetch reliably
 * gets Medium's inline images either.
 */
async function fetchViaFreedium(url: string): Promise<string | null> {
  try {
    return await fetchWithTimeout(`https://freedium-mirror.cfd/${url}`);
  } catch (err) {
    console.error(`[extractContent] freedium fetch failed for ${url}:`, err);
    return null;
  }
}

function extractOgImage(html: string): string | null {
  const patterns = [
    /<meta[^>]+property=["']og:image["'][^>]*content=["']([^"']*)["']/i,
    /<meta[^>]+content=["']([^"']*)["'][^>]*property=["']og:image["']/i,
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) return match[1];
  }
  return null;
}

// Byline/UI chrome that platforms like Medium interleave with the actual
// article markup near the top (read time, relative timestamp, clap/response
// separators) — not part of the content, so it's filtered rather than kept.
const CHROME_PATTERNS = [
  /^\d+\s*min(ute)?s?\s*read$/i,
  /^(just now|\d+\s*(second|minute|hour|day|week|month|year)s?\s*ago)$/i,
  /^[-–—•·\s]+$/,
];

function isChrome(text: string): boolean {
  return text.length < 3 || CHROME_PATTERNS.some((p) => p.test(text));
}

const HEADING_LEVEL: Record<string, 1 | 2 | 3> = { h1: 1, h2: 1, h3: 2, h4: 3, h5: 3, h6: 3 };

interface ExtractedCodeBlock {
  language: string;
  code: string;
  tokens?: { text: string; color?: string }[];
}

// A code block's real position in the article is masked with a marker
// paragraph before Readability runs — Readability's content scoring reliably
// strips <pre> entirely on Medium/Freedium's Shiki-highlighted markup
// (deeply nested per-token spans look like boilerplate to it), so extracting
// code has to happen on the raw pre-Readability DOM, leaving only a
// placeholder behind to mark where the real content goes once Readability
// is done. The control characters can't collide with real article text.
const CODEBLOCK_MARKER_OPEN = "CB";
const CODEBLOCK_MARKER_CLOSE = "";
const CODEBLOCK_MARKER_RE = /^CB(\d+)$/;

const SAFE_CSS_COLOR = /^(#[0-9a-fA-F]{3,8}|rgba?\([\d.\s,%]+\))$/;

/** Flattens a Shiki-highlighted <code> element's spans into colored text runs (color inherited by nesting). */
function extractColorTokens(root: Element): { text: string; color?: string }[] {
  const tokens: { text: string; color?: string }[] = [];
  function walk(node: Node, color?: string) {
    if (node.nodeType === 3) {
      const text = node.textContent ?? "";
      if (text) tokens.push(color ? { text, color } : { text });
      return;
    }
    if (node.nodeType !== 1) return;
    const el = node as Element;
    const styleColor = el.getAttribute("style")?.match(/color:\s*([^;]+)/)?.[1]?.trim();
    const nextColor = styleColor && SAFE_CSS_COLOR.test(styleColor) ? styleColor : color;
    for (const child of Array.from(el.childNodes)) walk(child, nextColor);
  }
  for (const child of Array.from(root.childNodes)) walk(child);
  return tokens;
}

/**
 * Pulls every <pre> out of the raw (pre-Readability) DOM, replacing each
 * with a marker paragraph at the same position, and returns the extracted
 * code in document order. Shiki (Freedium's highlighter) emits a light AND
 * dark themed <pre> per code block with identical text — only the dark one
 * is kept, matching ContentBlocks.tsx's fixed-dark code panel background.
 */
function extractCodeBlocksAndMask(doc: Document): ExtractedCodeBlock[] {
  const blocks: ExtractedCodeBlock[] = [];
  const indexByCode = new Map<string, number>();

  for (const pre of Array.from(doc.querySelectorAll("pre"))) {
    const codeEl = pre.querySelector("code");
    const code = (codeEl ?? pre).textContent?.replace(/\n$/, "") ?? "";
    if (!code.trim()) {
      pre.remove();
      continue;
    }

    const isDark = pre.className.includes("dark");
    const existingIndex = indexByCode.get(code);

    if (existingIndex !== undefined) {
      if (isDark) {
        const langMatch = (codeEl?.className ?? pre.className).match(/language-(\S+)/);
        blocks[existingIndex] = {
          language: langMatch?.[1] ?? blocks[existingIndex].language,
          code,
          tokens: codeEl ? extractColorTokens(codeEl) : blocks[existingIndex].tokens,
        };
      }
      pre.remove();
      continue;
    }

    const langMatch = (codeEl?.className ?? pre.className).match(/language-(\S+)/);
    const index = blocks.length;
    indexByCode.set(code, index);
    blocks.push({
      language: langMatch?.[1] ?? "text",
      code,
      tokens: codeEl ? extractColorTokens(codeEl) : undefined,
    });

    const marker = doc.createElement("p");
    marker.textContent = `${CODEBLOCK_MARKER_OPEN}${index}${CODEBLOCK_MARKER_CLOSE}`;
    pre.replaceWith(marker);
  }

  return blocks;
}

/**
 * Flattens an element's inline children to text, translating <strong>/<b>,
 * <em>/<i>, and inline <code> into lightweight markdown (**bold**,
 * _italic_, `code`) instead of dropping the formatting — components/
 * ContentBlocks.tsx's InlineText parses it back into styled spans on
 * render. Never emits raw HTML: this stays a plain string all the way to
 * the DB and back, so there's nothing here that needs sanitizing on output.
 */
function inlineTextOf(node: Node): string {
  let out = "";
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === 3) {
      out += child.textContent ?? "";
      continue;
    }
    if (child.nodeType !== 1) continue;
    const el = child as Element;
    const tag = el.tagName.toLowerCase();
    if (tag === "br") {
      out += " ";
    } else if (tag === "strong" || tag === "b") {
      out += `**${inlineTextOf(el)}**`;
    } else if (tag === "em" || tag === "i") {
      out += `_${inlineTextOf(el)}_`;
    } else if (tag === "code") {
      out += `\`${inlineTextOf(el)}\``;
    } else {
      out += inlineTextOf(el);
    }
  }
  return out.replace(/\s+/g, " ").trim();
}

/** Walks Readability's cleaned article HTML into our heading/paragraph/list/code/image block shape. */
function htmlToBlocks(articleHtml: string, codeBlocks: ExtractedCodeBlock[]): ContentBlock[] {
  const dom = new JSDOM(`<div id="root">${articleHtml}</div>`);
  const blocks: ContentBlock[] = [];
  const seenText = new Set<string>();
  const seenImages = new Set<string>();
  const usedCodeBlocks = new Set<number>();

  function pushText(text: string, push: (clean: string) => void) {
    const clean = text.replace(/\s+/g, " ").trim();
    if (!clean || seenText.has(clean) || isChrome(clean)) return;
    seenText.add(clean);
    push(clean);
  }

  function pushParagraph(clean: string) {
    blocks.push({ type: "paragraph", text: clean });
  }

  function walk(node: Element) {
    for (const el of Array.from(node.children)) {
      const tag = el.tagName.toLowerCase();

      if (tag === "img" || tag === "figure" || tag === "picture") {
        const img = tag === "img" ? el : el.querySelector("img");
        const src = img?.getAttribute("src") ?? null;
        if (img && src && !seenImages.has(src)) {
          seenImages.add(src);
          const caption = el.querySelector("figcaption");
          // Freedium annotates images with a real data-caption (e.g. "Nmap
          // Scan") — prefer it over figcaption/alt when present. Some sites
          // emit the literal string "None" as alt text (a stringified null
          // upstream) — treat that the same as no alt text at all.
          const label = img.getAttribute("data-caption") || (caption ? caption.textContent : img.getAttribute("alt"));
          const clean = label?.trim().toLowerCase() === "none" ? null : label;
          blocks.push({ type: "image", caption: clean || "Image", url: src });
        }
        continue;
      }

      if (tag in HEADING_LEVEL) {
        pushText(inlineTextOf(el), (clean) => blocks.push({ type: "heading", level: HEADING_LEVEL[tag], text: clean }));
        continue;
      }

      if (tag === "ul" || tag === "ol") {
        const items = Array.from(el.children)
          .filter((c) => c.tagName.toLowerCase() === "li")
          .map((li) => inlineTextOf(li).replace(/\s+/g, " ").trim())
          .filter((text) => text && !isChrome(text));
        if (items.length > 0) blocks.push({ type: "list", ordered: tag === "ol", items });
        continue;
      }

      if (tag === "li") {
        // Orphan <li> not under a ul/ol (shouldn't normally happen, but
        // Readability's cleanup can produce edge cases) — treat as its own
        // single-item list rather than dropping it.
        pushText(inlineTextOf(el), (clean) => blocks.push({ type: "list", ordered: false, items: [clean] }));
        continue;
      }

      if (tag === "p" || tag === "blockquote") {
        const markerMatch = (el.textContent ?? "").trim().match(CODEBLOCK_MARKER_RE);
        if (markerMatch) {
          const index = Number(markerMatch[1]);
          const codeBlock = codeBlocks[index];
          if (codeBlock && !usedCodeBlocks.has(index)) {
            usedCodeBlocks.add(index);
            blocks.push({ type: "code", language: codeBlock.language, code: codeBlock.code, tokens: codeBlock.tokens });
          }
          continue;
        }
        pushText(inlineTextOf(el), pushParagraph);
        continue;
      }

      // Containers with no direct text of their own — recurse instead of
      // dropping their children (Medium wraps nearly everything in divs).
      if (["div", "section", "article", "span"].includes(tag)) {
        walk(el);
      }
    }
  }

  walk(dom.window.document.getElementById("root")!);
  return blocks;
}

function parseBlocks(html: string, url: string): ContentBlock[] | null {
  const dom = new JSDOM(html, { url });
  const codeBlocks = extractCodeBlocksAndMask(dom.window.document);
  const article = new Readability(dom.window.document).parse();
  if (!article?.content) return null;

  const blocks = htmlToBlocks(article.content, codeBlocks);
  return blocks.length > 0 ? blocks : null;
}

function withCoverImageFrom(blocks: ContentBlock[], html: string): ContentBlock[] {
  if (blocks[0]?.type === "image") return blocks;
  const ogImage = extractOgImage(html);
  return ogImage ? [{ type: "image", caption: "Cover image", url: ogImage }, ...blocks] : blocks;
}

/**
 * When the article doesn't already open with an image, adds a single
 * og:image cover — always read from the *original* article URL, never a
 * mirror's own page (a proxy like freedium-mirror.cfd doesn't necessarily
 * carry the same og:image tag the source site does, so checking the
 * mirror's HTML silently drops the cover image for anything it succeeded on
 * for text but not images). Only fetches the original page when the caller
 * doesn't already have its HTML in hand (the browser/fetch tiers do; the
 * Freedium tier doesn't).
 *
 * Gated on the *first* block being an image, not "any image anywhere" —
 * the true cover almost always lives in the source page's header, outside
 * whatever Readability decides is the article body, so an article can
 * legitimately have both a header cover photo and unrelated inline images
 * further down; the latter shouldn't block adding the former.
 */
async function ensureCoverImage(blocks: ContentBlock[], originalUrl: string): Promise<ContentBlock[]> {
  if (blocks[0]?.type === "image") return blocks;
  try {
    const html = await fetchWithTimeout(originalUrl);
    return withCoverImageFrom(blocks, html);
  } catch (err) {
    console.error(`[extractContent] cover-image fetch failed for ${originalUrl}:`, err);
    return blocks;
  }
}

/**
 * Fetches an article URL and extracts its full readable body — text AND
 * inline images — via Mozilla's Readability (the same algorithm behind
 * Firefox Reader Mode). RSS feeds (Medium's especially) only ever provide a
 * one-line teaser, never the full post, so this is the only way to get real
 * article content.
 *
 * Freedium is tried first for *every* URL, not just literal medium.com
 * ones — Medium publications commonly run on their own custom domain
 * (systemweakness.com, osintteam.blog, infosecwriteups.com, …) while still
 * being Medium underneath, and there's no reliable way to tell from the
 * hostname alone. Freedium itself gates on this: it recognizes Medium's
 * page structure and returns real content, or fails fast (a 500, caught
 * and swallowed) for anything that isn't Medium — so trying it universally
 * costs one quick failed request for non-Medium sites and gets real inline
 * images for the (frequent) Medium-on-a-custom-domain case that a bare
 * `.endsWith("medium.com")` check would silently miss.
 *
 * Falls through to a headless browser, then plain fetch, when Freedium
 * doesn't pan out:
 *  - A real headless browser picks up lazy-loaded inline images a plain
 *    fetch can't see (fetch only ever gets the pre-hydration skeleton) —
 *    useful for non-Medium sites with their own lazy-loading.
 *  - Plain fetch always works for text; images only via a single og:image
 *    cover if Readability found none of its own.
 *
 * Returns null only if every tier fails (blocked, non-article page,
 * network error). On success, `source` records which tier actually
 * produced the content, so the UI can show how complete/reliable a
 * writeup's content is likely to be.
 */
export async function extractArticleContent(url: string): Promise<ExtractResult | null> {
  try {
    await assertPublicHttpUrl(url);
  } catch (err) {
    if (err instanceof UnsafeUrlError) {
      console.error(`[extractContent] blocked unsafe URL ${url}: ${err.message}`);
      return null;
    }
    throw err;
  }

  const freediumHtml = await fetchViaFreedium(url);
  if (freediumHtml && !isFailedPage(freediumHtml)) {
    const blocks = parseBlocks(freediumHtml, `https://freedium-mirror.cfd/${url}`);
    if (blocks) return { blocks: await ensureCoverImage(blocks, url), source: "freedium" };
  }

  let html: string | null = null;
  let source: ContentSource = "fetch";
  try {
    const rendered = await renderPage(url);
    if (!isFailedPage(rendered)) {
      html = rendered;
      source = "browser";
    } else {
      console.error(`[extractContent] browser render hit an error/not-found page for ${url}, falling back to fetch`);
    }
  } catch (err) {
    console.error(`[extractContent] browser render failed for ${url}, falling back to fetch:`, err);
  }
  if (!html) {
    try {
      const fetched = await fetchWithTimeout(url);
      if (isFailedPage(fetched)) {
        console.error(`[extractContent] fetch got an error/not-found page for ${url}`);
        return null;
      }
      html = fetched;
      source = "fetch";
    } catch (err) {
      console.error(`[extractContent] fetch fallback failed for ${url}:`, err);
      return null;
    }
  }

  try {
    const blocks = parseBlocks(html, url);
    return blocks ? { blocks: withCoverImageFrom(blocks, html), source } : null;
  } catch (err) {
    console.error(`[extractContent] Readability parse failed for ${url}:`, err);
    return null;
  }
}

function stripInlineMarkup(text: string): string {
  return text.replace(/\*\*(.+?)\*\*/g, "$1").replace(/_(.+?)_/g, "$1").replace(/`(.+?)`/g, "$1");
}

/** First N chars of the extracted blocks' text, for use as a short list-view excerpt. */
export function excerptFromBlocks(blocks: ContentBlock[], maxLen = 220): string | null {
  const text = blocks
    .filter((b): b is Extract<ContentBlock, { type: "paragraph" }> => b.type === "paragraph")
    .map((b) => b.text)
    .join(" ");
  const clean = stripInlineMarkup(stripTags(text));
  if (!clean) return null;
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 1).trimEnd()}…` : clean;
}
