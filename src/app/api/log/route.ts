/**
 * Client log sink — Phase 6 (Day 51–60).
 *
 * One tiny endpoint for every client-side signal:
 *   kind 'error'  — window.onerror + unhandledrejection (src/lib/observer.ts)
 *   kind 'vitals' — Web Vitals: LCP/INP/CLS/TTFB/FCP per device class
 *   kind 'queue'  — sync-queue health (flush failures etc.)
 *
 * Cost-effective ($0): one Turso table, per-IP in-memory rate limit,
 * strict payload caps. No third-party log service, no accounts.
 */
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getTurso } from '@/lib/turso'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/* ------------------------------ schema ------------------------------ */

const logSchema = z.object({
  kind: z.enum(['error', 'vitals', 'queue']),
  message: z.string().min(1).max(600),
  value: z.number().min(-1e9).max(1e9).optional(),
  rating: z.string().max(32).optional(),
  detail: z.string().max(1600).optional(),
  page: z.string().max(120).optional(),
  device: z.enum(['low', 'mid', 'high']).optional(),
  version: z.string().max(16).optional(),
  session: z.string().max(32).optional(),
})

/* ------------------------------ rate limit ------------------------------ */

/* In-memory sliding window: 30 requests/min per IP. Free tier friendly —
 * a runaway client (or abuse) can never flood the DB. */
const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 30
const buckets = new Map<string, number[]>()

function rateLimited(ip: string): boolean {
  const now = Date.now()
  const arr = (buckets.get(ip) ?? []).filter((t) => now - t < WINDOW_MS)
  if (arr.length >= MAX_PER_WINDOW) {
    buckets.set(ip, arr)
    return true
  }
  arr.push(now)
  buckets.set(ip, arr)
  // Opportunistic cleanup so the map never grows unbounded
  if (buckets.size > 5_000) {
    for (const [k, v] of buckets) {
      if (v.every((t) => now - t >= WINDOW_MS)) buckets.delete(k)
    }
  }
  return false
}

/* ------------------------------ migration ------------------------------ */

let schemaReady: Promise<void> | null = null

function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      const db = getTurso()
      await db.execute(`
        CREATE TABLE IF NOT EXISTS client_logs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          kind TEXT NOT NULL,
          message TEXT NOT NULL,
          value REAL,
          rating TEXT,
          detail TEXT,
          page TEXT,
          ua TEXT,
          device_class TEXT,
          version TEXT,
          session TEXT,
          created_at INTEGER NOT NULL
        )
      `)
      await db.execute(
        `CREATE INDEX IF NOT EXISTS idx_logs_kind_time ON client_logs (kind, created_at)`
      )
    })()
    schemaReady.catch(() => {
      schemaReady = null // allow retry on next request
    })
  }
  return schemaReady
}

/* ------------------------------ POST ------------------------------ */

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get('x-real-ip') ??
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'unknown'
  if (rateLimited(ip)) {
    return NextResponse.json({ ok: false, reason: 'rate' }, { status: 429 })
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 })
  }
  const parsed = logSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid payload' }, { status: 400 })
  }
  const d = parsed.data

  try {
    await ensureSchema()
    await getTurso().execute({
      sql: `INSERT INTO client_logs
              (kind, message, value, rating, detail, page, ua, device_class, version, session, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        d.kind,
        d.message,
        d.value ?? null,
        d.rating ?? null,
        d.detail ?? null,
        d.page ?? '/',
        (req.headers.get('user-agent') ?? '').slice(0, 200),
        d.device ?? 'mid',
        d.version ?? '',
        d.session ?? '',
        Date.now(),
      ],
    })
    // 204: empty + no retry magnet — a failed log write must never nag clients.
    return new NextResponse(null, { status: 204 })
  } catch (err) {
    // Same rule: never make clients retry logging. Swallow + 204.
    console.error('POST /api/log failed:', err)
    return new NextResponse(null, { status: 204 })
  }
}
