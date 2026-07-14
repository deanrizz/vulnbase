/**
 * postgres.js/Drizzle wrap the real Postgres error in `.cause` (a
 * PostgresError with a `code`) — the outer error's own `.message` is just
 * "Failed query: insert into ...", so checking `String(err)` alone never
 * actually matches a constraint name and ends up leaking the raw SQL +
 * params to the caller instead of a friendly message. Walk the cause chain
 * instead of trusting the top-level message.
 */
export function isUniqueViolation(err: unknown): boolean {
  let current: unknown = err;
  while (current instanceof Error) {
    if ("code" in current && current.code === "23505") return true;
    if (/unique constraint/i.test(current.message)) return true;
    current = current.cause;
  }
  return false;
}
