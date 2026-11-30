/**
 * GET /api/health — the one number the uptime cron watches.
 *
 * Answers in <1 s: is the server alive AND is the database reachable?
 * Turso free tier: a SELECT 1 costs nothing. no-store so the answer is
 * always a real probe, never a cache hit.
 */
import { NextResponse } from 'next/server'
import { APP_VERSION } from '@/lib/app-version'
import { getTurso } from '@/lib/turso'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const ts = Date.now()
  let db: 'up' | 'down' | 'unconfigured' = 'unconfigured'
  try {
    await getTurso().execute('SELECT 1')
    db = 'up'
  } catch (err) {
    // Missing env vars (local sandbox) are "unconfigured", real failures "down"
    const msg = err instanceof Error ? err.message : String(err)
    db = /Missing Turso config/i.test(msg) ? 'unconfigured' : 'down'
  }

  const ok = db !== 'down'
  return NextResponse.json(
    { ok, db, version: APP_VERSION, ts },
    { status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } }
  )
}
