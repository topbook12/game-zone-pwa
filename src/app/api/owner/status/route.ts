/**
 * Owner dashboard API — Phase 6 (Day 51–60).
 *
 * GET /api/owner/status?key=OWNER_KEY
 *
 * One round-trip that answers "is everything OK?":
 *   - live version + DB reachability
 *   - row counts for every table (null = table missing yet)
 *   - error rate (24 h / 7 d) + the 25 most recent client errors
 *   - Web Vitals rows (aggregated in the dashboard)
 *   - sync-queue health events (flush failures)
 *   - uptime probe history
 *   - fairness: shadow-flagged scores (Phase 7 anti-cheat #2) + review list
 *
 * Auth: `?key=` or `x-owner-key` must equal $OWNER_KEY (open when unset —
 * local dev). no-store: an owner dashboard is always live data.
 */
import { NextRequest, NextResponse } from 'next/server'
import { getTurso } from '@/lib/turso'
import { isOwnerRequest, ownerKeyFrom } from '@/lib/owner-auth'
import { APP_VERSION } from '@/lib/app-version'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/* ------------------------------ schema ------------------------------ */

let schemaReady: Promise<void> | null = null

function ensureObservabilitySchema(): Promise<void> {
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
      await db.execute(`
        CREATE TABLE IF NOT EXISTS uptime_log (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          ok INTEGER NOT NULL,
          detail TEXT,
          created_at INTEGER NOT NULL
        )
      `)
      // Phase 7 — shadow-flagged scores for the fairness review list
      await db.execute(`
        CREATE TABLE IF NOT EXISTS score_flags (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          game TEXT NOT NULL,
          player TEXT NOT NULL,
          device_id TEXT NOT NULL,
          score INTEGER NOT NULL,
          reason TEXT NOT NULL,
          detail TEXT,
          created_at INTEGER NOT NULL
        )
      `)
      await db.execute(
        `CREATE INDEX IF NOT EXISTS idx_flags_time ON score_flags (created_at)`
      )
      try {
        await db.execute(`ALTER TABLE push_subs ADD COLUMN owner INTEGER DEFAULT 0`)
      } catch {
        /* column already there */
      }
    })()
    schemaReady.catch(() => {
      schemaReady = null
    })
  }
  return schemaReady
}

/* ------------------------------ helpers ------------------------------ */

async function count(table: string, where = ''): Promise<number | null> {
  try {
    const rs = await getTurso().execute(`SELECT COUNT(*) AS n FROM ${table} ${where}`)
    return Number(rs.rows[0]?.n ?? 0)
  } catch {
    return null // table missing on older databases
  }
}

function num(v: unknown): number {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

function clipDetail(s: unknown): string | null {
  const str = String(s ?? '')
  return str ? str.slice(0, 500) : null
}

interface LogRow {
  id: number
  message: string
  value: number | null
  rating: string | null
  detail: string | null
  page: string | null
  device: string | null
  version: string | null
  session: string | null
  at: number
}

async function recentLogs(kind: string, limit: number): Promise<LogRow[]> {
  try {
    const rs = await getTurso().execute({
      sql: `SELECT id, message, value, rating, detail, page, device_class, version, session, created_at
            FROM client_logs WHERE kind = ? ORDER BY created_at DESC, id DESC LIMIT ${limit}`,
      args: [kind],
    })
    return rs.rows.map((r) => ({
      id: num(r.id),
      message: String(r.message ?? ''),
      value: r.value === null ? null : num(r.value),
      rating: r.rating === null ? null : String(r.rating),
      detail: clipDetail(r.detail),
      page: r.page === null ? null : String(r.page),
      device: r.device_class === null ? null : String(r.device_class),
      version: r.version === null ? null : String(r.version),
      session: r.session === null ? null : String(r.session),
      at: num(r.created_at),
    }))
  } catch {
    return []
  }
}

interface FlagRow {
  id: number
  game: string
  player: string
  device: string
  score: number
  reason: string
  detail: string | null
  at: number
}

/** Recent shadow-flagged scores for the fairness review list (Phase 7). */
async function recentFlags(limit: number): Promise<FlagRow[]> {
  try {
    const rs = await getTurso().execute({
      sql: `SELECT id, game, player, device_id, score, reason, detail, created_at
            FROM score_flags ORDER BY created_at DESC, id DESC LIMIT ${limit}`,
    })
    return rs.rows.map((r) => ({
      id: num(r.id),
      game: String(r.game ?? ''),
      player: String(r.player ?? ''),
      device: String(r.device_id ?? ''),
      score: num(r.score),
      reason: String(r.reason ?? ''),
      detail: r.detail === null ? null : String(r.detail).slice(0, 300),
      at: num(r.created_at),
    }))
  } catch {
    return []
  }
}

/* ------------------------------ GET ------------------------------ */

export async function GET(req: NextRequest) {
  const key = ownerKeyFrom(req.nextUrl.searchParams, req.headers.get('x-owner-key'))
  if (!isOwnerRequest(key)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  const now = Date.now()
  const day1 = now - 86_400_000
  const week = now - 7 * 86_400_000

  try {
    await ensureObservabilitySchema()
    const db = await getTurso().execute('SELECT 1')

    const [
      scores,
      referrals,
      subs,
      ownerSubs,
      coinEvents,
      cloudSaves,
      premiumDevices,
      logs,
      errors24h,
      errors7d,
      subs24h,
      plays24h,
      plays7d,
      flags24h,
      flags7d,
      errRows,
      vitalRows,
      queueRows,
      flagRows,
      uptimeRows,
    ] = await Promise.all([
      count('scores'),
      count('referrals'),
      count('push_subs'),
      count('push_subs', 'WHERE owner = 1'),
      count('coin_events'),
      count('cloud_saves'),
      count('premium_devices'),
      count('client_logs'),
      count('client_logs', `WHERE kind = 'error' AND created_at >= ${day1}`),
      count('client_logs', `WHERE kind = 'error' AND created_at >= ${week}`),
      count('push_subs', `WHERE created_at >= ${day1}`),
      count('scores', `WHERE created_at >= ${day1}`),
      count('scores', `WHERE created_at >= ${week}`),
      count('score_flags', `WHERE created_at >= ${day1}`),
      count('score_flags', `WHERE created_at >= ${week}`),
      recentLogs('error', 25),
      recentLogs('vitals', 40),
      recentLogs('queue', 15),
      recentFlags(25),
      (async () => {
        try {
          const rs = await getTurso().execute(
            `SELECT ok, detail, created_at FROM uptime_log ORDER BY created_at DESC, id DESC LIMIT 20`
          )
          return rs.rows.map((r) => ({
            ok: num(r.ok) === 1,
            detail: r.detail === null ? null : String(r.detail).slice(0, 300),
            at: num(r.created_at),
          }))
        } catch {
          return []
        }
      })(),
    ])

    return NextResponse.json(
      {
        version: APP_VERSION,
        dbUp: db.rows.length > 0,
        ts: now,
        counts: {
          scores,
          referrals,
          pushSubs: subs,
          ownerSubs,
          coinEvents,
          cloudSaves,
          premiumDevices,
          clientLogs: logs,
          errors24h,
          errors7d,
          subs24h,
          plays24h,
          plays7d,
        },
        errors: errRows,
        vitals: vitalRows,
        queue: queueRows,
        uptime: uptimeRows,
        flags: flagRows,
        flags24h,
        flags7d,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (err) {
    console.error('GET /api/owner/status failed:', err)
    // DB fully down is still valid dashboard data — say so honestly.
    return NextResponse.json(
      { version: APP_VERSION, dbUp: false, ts: now, counts: null },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    )
  }
}
