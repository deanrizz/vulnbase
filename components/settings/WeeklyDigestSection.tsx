"use client";

import { useState } from "react";
import { sendWeeklyDigestNowAction } from "@/app/settings/actions";
import { timeAgo } from "@/lib/format";
import { useToast } from "@/components/Toast";
import SectionCard from "./SectionCard";

export default function WeeklyDigestSection({
  connected,
  lastSent,
}: {
  connected: boolean;
  lastSent: Date | null;
}) {
  const { showToast } = useToast();
  const [sending, setSending] = useState(false);

  async function handleSend() {
    setSending(true);
    const result = await sendWeeklyDigestNowAction();
    setSending(false);
    if (result.ok) showToast("Weekly digest sent — check Telegram.");
    else showToast(result.error ?? "Failed to send digest.", "error");
  }

  return (
    <SectionCard title="Weekly Watchlist Digest">
      <p className="text-[12.5px] text-text-muted mb-3">
        Every Monday at 09:00, sends a Telegram summary of how many CVEs match each tracked technology.
      </p>

      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={handleSend}
          disabled={!connected || sending}
          className="px-3.5 py-2 rounded-[4px] border border-border text-text-secondary text-[12.5px] font-semibold hover:border-border-hover disabled:opacity-50 active:scale-95 transition-transform disabled:active:scale-100"
        >
          {sending ? "Sending…" : "Send Now"}
        </button>
        <span className="text-[12px] text-text-muted ml-1">last sent: {timeAgo(lastSent)}</span>
      </div>
      {!connected && (
        <p className="text-[12px] text-text-faint mt-2">Connect Telegram above to enable this.</p>
      )}
    </SectionCard>
  );
}
