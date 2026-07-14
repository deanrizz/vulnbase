/**
 * Rolling-window rate limiter for NVD 2.0: 5 req/30s without an API key,
 * 50 req/30s with one. We apply a safety margin below the documented cap.
 */
export class RollingWindowRateLimiter {
  private readonly windowMs: number;
  private readonly maxRequests: number;
  private timestamps: number[] = [];

  constructor(maxRequests: number, windowMs: number) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  async acquire(): Promise<void> {
    for (;;) {
      const now = Date.now();
      this.timestamps = this.timestamps.filter((t) => now - t < this.windowMs);

      if (this.timestamps.length < this.maxRequests) {
        this.timestamps.push(now);
        return;
      }

      const oldest = this.timestamps[0];
      const waitMs = this.windowMs - (now - oldest) + 25; // small margin
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }
}

const WINDOW_MS = 30_000;
// Safety margin under the documented 5/30s and 50/30s caps.
const unkeyedLimiter = new RollingWindowRateLimiter(4, WINDOW_MS);
const keyedLimiter = new RollingWindowRateLimiter(45, WINDOW_MS);

/**
 * Picks the keyed or unkeyed bucket based on *current* key presence — since
 * the key can be set at runtime via Settings (not just `.env`), this can't
 * be decided once at module load.
 */
export function nvdRateLimiterFor(hasApiKey: boolean): RollingWindowRateLimiter {
  return hasApiKey ? keyedLimiter : unkeyedLimiter;
}
