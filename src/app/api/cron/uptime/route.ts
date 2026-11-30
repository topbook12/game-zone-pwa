/**
 * Daily uptime watchdog — Phase 6 (Day 51–60), Vercel cron (04:00 UTC).
 *
 * 1. Probe the DB (SELECT 1) — the only infrastructure that can break.
 * 2. Watch the player-side error rate (client_logs, 24 h) for spikes.
 * 3. Write an uptime_log row (the admin page graphs these).
 * 4. Anything unhealthy → Web Push alert to the OWNER's device(s)
 *    (subscriptions flagged owner = 1, registered via /owner).
 * 5. Keep the table tiny: prune everything but the last 400 rows.
 *
 * Auth: Bearer $CRON_SECRET (Vercel adds it automatically) — same pattern
 * as the daily reminder cron.
 */
import { NextRequest, NextResponse } from 'next/server'
import { getTurso } from '@/lib/turso'
import { sendOwnerPush } from '@/lib/owner-push'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const ERROR_SPIKE_THRESHOLD = 50 // player errors in 24 h → owner alert
const KEEP_ROWS = 400

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) return true // local dev convenience
  const header = req.headers.get('authorization') ?? ''
  if (header === `Bearer ${secret}`) return true
  return req.nextUrl.searchParams.get('key') === secret
}

export async function GET(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  const now = Date.now()
  let dbUp = false
  let dbDetail = 'SELECT 1 ok'
  let errors24h: number | null = null

  try {
    await getTurso().execute('SELECT 1')
    dbUp = true
  } catch (err) {
    dbDetail = err instanceof Error ? err.message.slice(0, 300) : String(err).slice(0, 300)
  }

  if (dbUp) {
    try {
      const rs = await getTurso().execute({
        sql: `SELECT COUNT(*) AS n FROM client_logs WHERE kind = 'error' AND created_at >= ?`,
        args: [now - 86_400_000],
      })
      errors24h = Number(rs.rows[0]?.n ?? 0)
    } catch {
      errors24h = null // logs table missing yet — not a health problem
    }
  }

  const unhealthy = !dbUp || (errors24h !== null && errors24h > ERROR_SPIKE_THRESHOLD)

  // Record the probe (best effort — a failing DB means this write fails too)
  if (dbUp) {
    try {
      const db = getTurso()
      await db.execute({
        sql: `INSERT INTO uptime_log (ok, detail, created_at) VALUES (?, ?, ?)`,
        args: [unhealthy ? 0 : 1, unhealthy ? dbDetail : null, now],
      })
      await db.execute(`
        DELETE FROM uptime_log WHERE id NOT IN (
          SELECT id FROM uptime_log ORDER BY created_at DESC, id DESC LIMIT ${KEEP_ROWS}
        )
      `)
    } catch {
      /* ignore */
    }
  }

  let alert: { sent: number; removed: number } | null = null
  if (unhealthy) {
    const title = '🚨 Game Zone alert'
    const body = !dbUp
      ? `⬇ Database unreachable — ${dbDetail} · ডাটাবেজ ডাউন, admin পেজ দেখুন`
      : `Error spike: ${errors24h} player errors in 24 h · এরর স্পাইক, admin পেজ দেখুন`
    try {
      alert = await sendOwnerPush({ title, body, url: '/owner', tag: 'gz-alert' })
    } catch {
      alert = { sent: 0, removed: 0 } // VAPID unset — cron still returns the facts
    }
  }

  return NextResponse.json({
    ok: !unhealthy,
    dbUp,
    errors24h,
    alert,
    ts: now,
  })
}
