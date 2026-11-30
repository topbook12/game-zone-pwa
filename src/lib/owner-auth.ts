/**
 * Owner identity — Phase 6 (Day 51–60).
 *
 * The owner is not an account: it is a secret key that gates the admin page
 * API and marks one push subscription as "the owner's own device".
 *
 * Zero cost: env var + a WHERE owner = 1. If OWNER_KEY is unset (local dev)
 * the gate is open — same convenience pattern as CRON_SECRET.
 */
export function isOwnerRequest(key: string | null | undefined): boolean {
  const expected = process.env.OWNER_KEY
  if (!expected) return true // local dev convenience
  return typeof key === 'string' && key === expected
}

/** Extract `?key=` or the `x-owner-key` header from a request URL object. */
export function ownerKeyFrom(
  searchParams: URLSearchParams,
  header: string | null
): string | null {
  return searchParams.get('key') ?? header ?? null
}
