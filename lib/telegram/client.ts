import { getTelegramConfig } from "@/lib/settings/telegram";

export interface TelegramSendResult {
  ok: boolean;
  messageId?: string;
  error?: string;
}

/** Sends a message via the Telegram Bot API using whatever config is currently active (DB or env). */
export async function sendTelegramMessage(text: string): Promise<TelegramSendResult> {
  const config = await getTelegramConfig();
  if (!config.botToken || !config.chatId) {
    return { ok: false, error: "Telegram is not configured (missing bot token or chat id)." };
  }

  try {
    const res = await fetch(`https://api.telegram.org/bot${config.botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: config.chatId,
        text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    });

    const data = (await res.json()) as {
      ok: boolean;
      result?: { message_id: number };
      description?: string;
    };

    if (!data.ok) {
      return { ok: false, error: data.description ?? `Telegram API error (${res.status})` };
    }

    return { ok: true, messageId: String(data.result?.message_id ?? "") };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export const SEVERITY_EMOJI: Record<string, string> = {
  critical: "🔴",
  high: "🟠",
  medium: "🟡",
  low: "🔵",
  info: "⚪",
};

function truncate(s: string, max: number): string {
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}

export interface CveAlertInput {
  cveId: string;
  severity: string;
  cvss: number | null;
  epss: number | null;
  kev: boolean;
  hasPoc: boolean;
  summary: string | null;
  product: string;
  detailUrl: string;
  /** Prefixes the message with a "TEST ALERT" banner — for the Settings "Send Test Alert" preview. */
  isTest?: boolean;
}

/**
 * Telegram HTML-formatted CVE alert. Sections are separated by a blank line
 * so the message scans top-to-bottom instead of reading as one dense block:
 *
 *   [banner: TEST / KEV — only if applicable]
 *
 *   <b>CVE-ID</b>  {emoji} SEVERITY
 *
 *   {summary excerpt}
 *
 *   📊 CVSS · EPSS · PoC
 *   📦 Matched: <code>product version</code>
 *
 *   🔗 link
 */
export function formatCveAlertMessage(input: CveAlertInput): string {
  const emoji = SEVERITY_EMOJI[input.severity] ?? "⚪";
  const blocks: string[] = [];

  const banners: string[] = [];
  if (input.isTest) banners.push("🧪 <b>TEST ALERT</b> — preview only, not a real match");
  if (input.kev) banners.push("🚨 <b>ACTIVELY EXPLOITED</b> — listed in CISA's KEV catalog");
  if (banners.length > 0) blocks.push(banners.join("\n"));

  blocks.push(
    `<b>${escapeHtml(input.cveId)}</b>  ${emoji} ${escapeHtml(input.severity.toUpperCase())}`,
  );

  if (input.summary) {
    blocks.push(truncate(escapeHtml(input.summary), 220));
  }

  const epssPct = input.epss !== null ? `${(input.epss * 100).toFixed(1)}%` : "—";
  const epssBadge = input.epss !== null && input.epss >= 0.5 ? " ⚠️" : "";
  blocks.push(
    [
      `📊 CVSS <b>${input.cvss?.toFixed(1) ?? "—"}</b>  ·  EPSS <b>${epssPct}</b>${epssBadge}  ·  PoC <b>${input.hasPoc ? "Yes" : "No"}</b>`,
      `📦 Matched: <code>${escapeHtml(input.product)}</code>`,
    ].join("\n"),
  );

  blocks.push(`🔗 <a href="${input.detailUrl}">Open in VulnBase</a>`);

  return blocks.join("\n\n");
}
