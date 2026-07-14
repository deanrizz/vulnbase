"use client";

import { useState } from "react";
import { saveTelegramAction, disconnectTelegramAction, sendTestAlertAction } from "@/app/settings/actions";
import { useToast } from "@/components/Toast";
import SectionCard from "./SectionCard";

export default function TelegramSection({
  connected,
  source,
  maskedToken,
  maskedChatId,
}: {
  connected: boolean;
  source: "db" | "env" | "none";
  maskedToken: string | null;
  maskedChatId: string | null;
}) {
  const { showToast } = useToast();
  const [botToken, setBotToken] = useState("");
  const [chatId, setChatId] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const result = await saveTelegramAction(botToken, chatId);
    setSaving(false);
    if (result.ok) {
      setBotToken("");
      setChatId("");
      showToast("Telegram connected.");
    } else {
      showToast(result.error ?? "Failed to connect Telegram.", "error");
    }
  }

  async function handleDisconnect() {
    await disconnectTelegramAction();
    showToast("Telegram disconnected.");
  }

  async function handleTest() {
    setTesting(true);
    const result = await sendTestAlertAction();
    setTesting(false);
    if (result.ok) showToast("Test alert sent — check Telegram.");
    else showToast(result.error ?? "Failed to send test alert.", "error");
  }

  return (
    <SectionCard title="Telegram Bot">
      <p className="text-[12.5px] text-text-muted mb-3">
        Pushes an alert for each new CVE matching a Watchlist technology.
      </p>

      <div className="flex items-center gap-2 mb-3">
        <span
          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
            connected ? "text-success bg-success/10" : "text-text-muted bg-elevated"
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${connected ? "bg-success" : "bg-text-disabled"}`} />
          {connected ? `Connected (${source === "db" ? "Settings" : "env"})` : "Not configured"}
        </span>
      </div>

      {connected && maskedToken && maskedChatId && (
        <div className="font-mono text-[11.5px] text-text-muted mb-3 flex flex-col gap-0.5">
          <span>token: {maskedToken}</span>
          <span>chat: {maskedChatId}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="flex flex-col gap-2">
        <input
          type="password"
          value={botToken}
          onChange={(e) => setBotToken(e.target.value)}
          placeholder="Bot token"
          className="bg-elevated border border-border rounded-[4px] px-3 py-2 text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
        />
        <input
          type="password"
          value={chatId}
          onChange={(e) => setChatId(e.target.value)}
          placeholder="Chat ID"
          className="bg-elevated border border-border rounded-[4px] px-3 py-2 text-[13px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={saving || !botToken || !chatId}
            className="px-3.5 py-2 rounded-[4px] bg-accent-solid text-[#0d0f12] text-[12.5px] font-semibold disabled:opacity-50 active:scale-95 transition-transform disabled:active:scale-100"
          >
            {saving ? "Saving…" : "Connect"}
          </button>
          {connected && (
            <button
              type="button"
              onClick={handleDisconnect}
              className="px-3.5 py-2 rounded-[4px] border border-border text-text-secondary text-[12.5px] font-semibold hover:border-border-hover active:scale-95 transition-transform"
            >
              Disconnect
            </button>
          )}
          <button
            type="button"
            onClick={handleTest}
            disabled={!connected || testing}
            className="ml-auto px-3.5 py-2 rounded-[4px] border border-border text-text-secondary text-[12.5px] font-semibold hover:border-border-hover disabled:opacity-50 active:scale-95 transition-transform disabled:active:scale-100"
          >
            {testing ? "Sending…" : "Send Test Alert"}
          </button>
        </div>
      </form>
    </SectionCard>
  );
}
