/**
 * Weekly owner digest — Phase 6 (Day 51–60), Vercel cron (Sundays 09:00 UTC
 * = 15:00 Dhaka). Rolls the last 7 days into one push on the owner's device:
 *
 *   plays (score submissions per game + unique devices)
 *   coins (earned vs spent through the audited ledger)
 *   errors (count + top offenders)
 *   uptime (healthy probes / probes)
 *
 * Auth: Bearer $CRON_SECRET — same pattern as the other crons. $0 cost:
 * a handful of Turso aggregates + ≤ 4 KB push payload.
 */
import { NextRequest, NextResponse } from 'next/server'
import { getTurso } from '@/lib/turso'
import { sendOwnerPush } from '@/lib/owner-push'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) return true // local dev convenience
  const header = req.headers.get('authorization') ?? ''
  if (header === `Bearer ${secret}`) return true
  return req.nextUrl.searchParams.get('key') === secret
}

function num(v: unknown): number {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

async function safeRows(sql: string, args: (string | number)[] = []): Promise<Record<string, unknown>[]> {
  try {
    const rs = await getTurso().execute({ sql, args })
    return rs.rows as unknown as Record<string, unknown>[]
  } catch {
    return []
  }
}

export async function GET(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  const now = Date.now()
  const week = now - 7 * 86_400_000

  const [playTotals, perGame, coinRows, errCount, topErrors, newSubs, uptime] = await Promise.all([
    safeRows(
      `SELECT COUNT(*) AS n, COUNT(DISTINCT device_id) AS devices FROM scores WHERE created_at >= ?`,
      [week]
    ),
    safeRows(
      `SELECT game, COUNT(*) AS n FROM scores WHERE created_at >= ? GROUP BY game ORDER BY n DESC LIMIT 3`,
      [week]
    ),
    safeRows(`SELECT type, SUM(amount) AS total FROM coin_events WHERE ts >= ? GROUP BY type`, [week]),
    safeRows(`SELECT COUNT(*) AS n FROM client_logs WHERE kind = 'error' AND created_at >= ?`, [week]),
    safeRows(
      `SELECT message, COUNT(*) AS n FROM client_logs WHERE kind = 'error' AND created_at >= ?
       GROUP BY message ORDER BY n DESC LIMIT 3`,
      [week]
    ),
    safeRows(`SELECT COUNT(*) AS n FROM push_subs WHERE created_at >= ?`, [week]),
    safeRows(`SELECT COUNT(*) AS total, SUM(ok) AS okN FROM uptime_log WHERE created_at >= ?`, [week]),
  ])

  const plays = num(playTotals[0]?.n)
  const devices = num(playTotals[0]?.devices)
  const coinsEarned = num(coinRows.find((r) => String(r.type) === 'play')?.total)
  const coinsFromAds = num(coinRows.find((r) => String(r.type) === 'ad')?.total)
  const coinsSpent = Math.abs(num(coinRows.find((r) => String(r.type) === 'spend')?.total))
  const errors = num(errCount[0]?.n)

  const lines: string[] = [`📅 ${plays} plays · ${devices} devices`]
  if (perGame.length > 0) {
    const top = perGame.map((r) => `${r.game} ${num(r.n)}`).join(' · ')
    lines.push(`🏆 ${top}`)
  }
  if (coinsEarned || coinsFromAds || coinsSpent) {
    lines.push(`🪙 +${coinsEarned + coinsFromAds} / −${coinsSpent}`)
  }
  lines.push(errors > 0 ? `🚨 ${errors} errors` : '✅ 0 errors')
  if (uptime.length > 0) {
    const total = num(uptime[0]?.total)
    const okN = num(uptime[0]?.okN)
    if (total > 0) lines.push(`📡 ${okN}/${total} uptime OK`)
  }

  let alert: { sent: number; removed: number } | null = null
  try {
    alert = await sendOwnerPush({
      title: '📊 Game Zone weekly digest',
      body: lines.join('\n'),
      url: '/owner',
      tag: 'gz-digest',
    })
  } catch {
    alert = { sent: 0, removed: 0 }
  }

  return NextResponse.json({
    ok: true,
    week: { plays, devices, errors, coinsEarned, coinsFromAds, coinsSpent, newSubs: num(newSubs[0]?.n) },
    topErrors: topErrors.map((r) => ({ message: String(r.message), n: num(r.n) })),
    push: alert,
  })
}
