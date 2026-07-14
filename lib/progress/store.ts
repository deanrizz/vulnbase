/**
 * In-memory progress tracker for long-running sync/import jobs (CVE sync,
 * RSS writeup import, bulk writeup import) — polled by the Settings UI so
 * "Run Now" buttons can show a live count instead of just a spinner.
 *
 * Module-level singleton is fine here: this is a single-process personal
 * tool, not a multi-instance deployment, so there's exactly one process
 * that could ever be running a given job.
 */

export const PROGRESS_KEYS = {
  cveSync: "cve-sync",
  rssImport: "rss-import",
  bulkWriteupImport: "bulk-writeup-import",
} as const;

export interface ProgressState {
  running: boolean;
  current: number;
  total: number | null;
  label: string;
  startedAt: number;
  finishedAt: number | null;
}

const store = new Map<string, ProgressState>();

export function startProgress(key: string, label: string) {
  store.set(key, { running: true, current: 0, total: null, label, startedAt: Date.now(), finishedAt: null });
}

export function updateProgress(key: string, current: number, total?: number | null) {
  const s = store.get(key);
  if (!s) return;
  s.current = current;
  if (total !== undefined) s.total = total;
}

export function finishProgress(key: string) {
  const s = store.get(key);
  if (s) {
    s.running = false;
    s.finishedAt = Date.now();
  }
}

export function getProgress(key: string): ProgressState | null {
  return store.get(key) ?? null;
}
