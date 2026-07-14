/**
 * Lightweight brute-force mitigation for /login — no CAPTCHA/external
 * service, just an in-memory exponential backoff per username (same
 * single-process-is-fine tradeoff as lib/progress/store.ts). Each failed
 * attempt for a username doubles the lockout before the next attempt is
 * even checked, capped at MAX_DELAY_MS. Resets on a successful login or a
 * server restart.
 */

interface ThrottleState {
  failures: number;
  lockedUntil: number;
}

const attempts = new Map<string, ThrottleState>();

const BASE_DELAY_MS = 500;
const MAX_DELAY_MS = 8000;

function normalize(username: string): string {
  return username.trim().toLowerCase();
}

/** Ms remaining before this username may attempt login again (0 if clear to try). */
export function getRemainingDelay(username: string): number {
  const state = attempts.get(normalize(username));
  if (!state) return 0;
  return Math.max(0, state.lockedUntil - Date.now());
}

export function recordFailedAttempt(username: string): void {
  const key = normalize(username);
  const state = attempts.get(key) ?? { failures: 0, lockedUntil: 0 };
  state.failures += 1;
  const delay = Math.min(BASE_DELAY_MS * 2 ** (state.failures - 1), MAX_DELAY_MS);
  state.lockedUntil = Date.now() + delay;
  attempts.set(key, state);
}

export function clearAttempts(username: string): void {
  attempts.delete(normalize(username));
}
