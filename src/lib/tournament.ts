/**
 * Weekly tournament helpers — shared by client + server (zero deps).
 *
 * Tournament weeks reset Monday 00:00 UTC so every player worldwide
 * competes in the same window (Phase 3, Day 26–45).
 */

/** Millis timestamp of this week's Monday 00:00 UTC. */
export function weekStartUtcMs(d: Date = new Date()): number {
  const utcMidnight = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
  const day = new Date(utcMidnight).getUTCDay() // 0 = Sunday
  const daysSinceMonday = (day + 6) % 7
  return utcMidnight - daysSinceMonday * 86_400_000
}

/** ISO-8601 week key like "2026-W07" — stable identifier for a tournament week. */
export function weekKey(d: Date = new Date()): string {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
  const day = t.getUTCDay() || 7 // Sunday → 7
  t.setUTCDate(t.getUTCDate() + 4 - day) // jump to this week's Thursday
  const yearStart = Date.UTC(t.getUTCFullYear(), 0, 1)
  const week = Math.ceil(((t.getTime() - yearStart) / 86_400_000 + 1) / 7)
  return `${t.getUTCFullYear()}-W${String(week).padStart(2, '0')}`
}

/* ------------------------------ monthly seasons (Phase 7) ------------------------------ */

/** ISO month key like "2026-02" — one tournament season per calendar month UTC. */
export function monthKey(d: Date = new Date()): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

/** Millis timestamp of the first day (00:00 UTC) of the month containing d. */
export function monthStartUtcMs(d: Date = new Date()): number {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)
}

/** [start, endExclusive) millis for an ISO month key like "2026-02". */
export function monthRangeUtcMs(key: string): [number, number] {
  const [y, m] = key.split('-').map(Number)
  const start = Date.UTC(y, (m || 1) - 1, 1)
  const end = Date.UTC(m === 12 ? y + 1 : y, m === 12 ? 0 : m, 1)
  return [start, end]
}

/** The n months before (and excluding) the given month, oldest first. */
export function recentMonths(n: number, d: Date = new Date()): string[] {
  const out: string[] = []
  const y = d.getUTCFullYear()
  const m = d.getUTCMonth()
  for (let i = 1; i <= n; i++) {
    const dt = new Date(Date.UTC(y, m - i, 1))
    out.push(monthKey(dt))
  }
  return out.reverse()
}

/** Friendly label "Feb 2026" from an ISO month key. */
export function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(Date.UTC(y, (m || 1) - 1, 1))
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })
}
