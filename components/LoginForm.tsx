"use client";

import { useState } from "react";
import { loginAction } from "@/app/login/actions";

export default function LoginForm({ next }: { next: string }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const result = await loginAction(username, password, next);
    if (!result.ok) {
      setError(result.error ?? "Incorrect username or password.");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <div>
        <label className="text-[11px] uppercase tracking-wide text-text-faint font-semibold block mb-1.5">
          Username
        </label>
        <input
          autoFocus
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="w-full bg-elevated border border-border rounded-[4px] px-3 py-2 text-[13px] text-text-primary focus:outline-none focus:border-accent"
        />
      </div>
      <div>
        <label className="text-[11px] uppercase tracking-wide text-text-faint font-semibold block mb-1.5">
          Password
        </label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full bg-elevated border border-border rounded-[4px] px-3 py-2 text-[13px] text-text-primary focus:outline-none focus:border-accent"
        />
      </div>
      {error && <p className="text-[12.5px] text-critical">{error}</p>}
      <button
        type="submit"
        disabled={submitting || !username || !password}
        className="px-3.5 py-2 rounded-[4px] bg-accent-solid text-[#0d0f12] text-[12.5px] font-semibold disabled:opacity-50 active:scale-95 transition-transform disabled:active:scale-100"
      >
        {submitting ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
