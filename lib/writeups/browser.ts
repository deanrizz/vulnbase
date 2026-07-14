import { chromium, type Browser } from "playwright";

let browserPromise: Promise<Browser> | null = null;

function getBrowser(): Promise<Browser> {
  if (!browserPromise) {
    browserPromise = chromium.launch({ headless: true });
  }
  return browserPromise;
}

/** Call once at the end of a batch job (RSS import cycle, backfill script) — not needed per-page. */
export async function closeBrowser(): Promise<void> {
  if (!browserPromise) return;
  const browser = await browserPromise;
  await browser.close();
  browserPromise = null;
}

/**
 * Renders a URL in headless Chromium and returns the fully-hydrated HTML.
 * Needed for sites like Medium that lazy-load inline images via an
 * intersection observer — a plain fetch() only ever sees the pre-hydration
 * skeleton, where content images are placeholder <img> tags with no `src`
 * at all. Scrolling through the page after load triggers the observer for
 * images further down than the initial viewport.
 */
export async function renderPage(url: string, timeoutMs = 20_000): Promise<string> {
  const browser = await getBrowser();
  const context = await browser.newContext({
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    viewport: { width: 1280, height: 900 },
  });
  try {
    const page = await context.newPage();
    const response = await page.goto(url, { waitUntil: "networkidle", timeout: timeoutMs });
    if (response && !response.ok()) {
      throw new Error(`Failed to render: ${response.status()} ${response.statusText()}`);
    }
    await page.waitForTimeout(1000);

    // Walk down the page so every lazy-load image's intersection fires —
    // a single scrollTo(bottom) can outrun the observer on a long article.
    const height = await page.evaluate(() => document.body.scrollHeight);
    for (let y = 0; y < height; y += 800) {
      await page.evaluate((pos) => window.scrollTo(0, pos), y);
      await page.waitForTimeout(150);
    }
    await page.waitForTimeout(500);

    return await page.content();
  } finally {
    await context.close();
  }
}
