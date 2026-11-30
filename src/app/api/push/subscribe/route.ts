/**
 * Push subscription registry — stores Web Push endpoints on Turso.
 *
 * POST   /api/push/subscribe  { subscription, tz }  → upsert one device
 * DELETE /api/push/subscribe  { endpoint }          → remove (opt-out)
 *
 * Cost: rows are tiny; the daily cron is the only sender. No accounts.
 */
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getTurso } from '@/lib/turso'
import { isOwnerRequest } from '@/lib/owner-auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const SubSchema = z.object({
  subscription: z.object({
    endpoint: z.string().url().max(500),
    keys: z.object({
      p256dh: z.string().min(10).max(300),
      auth: z.string().min(6).max(300),
    }),
  }),
  /** getTimezoneOffset() minutes (UTC − local). Lets the cron hit ~7 PM local. */
  tz: z.number().int().min(-900).max(900),
  /** UI language for the daily-reminder copy (Phase 5). Optional → 'en'. */
  lang: z.enum(['en', 'bn']).optional(),
  /** Phase 6: owner device flag — requires the OWNER_KEY below. */
  owner: z.literal(1).optional(),
  key: z.string().max(128).optional(),
})

const UnsubSchema = z.object({
  endpoint: z.string().url().max(500),
})

export async function POST(req: NextRequest) {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 })
  }
  const parsed = SubSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid payload' }, { status: 400 })
  }
  const { endpoint, keys } = parsed.data.subscription
  const lang = parsed.data.lang ?? 'en'
  // Phase 6: marking a device as the OWNER's needs the secret key. A player
  // can never flag themselves (owner: 1 without the key → 401).
  const ownerClaim = parsed.data.owner === 1
  if (ownerClaim && !isOwnerRequest(parsed.data.key)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }
  const ownerFlag = ownerClaim ? 1 : 0
  try {
    // Phase 5 migration: older databases lack the lang column. ALTER is a
    // no-op error (duplicate column) once it exists — safe to run every time.
    try {
      await getTurso().execute(`ALTER TABLE push_subs ADD COLUMN lang TEXT`)
    } catch {
      /* column already there */
    }
    // Phase 6 migration: the owner column (same idempotent pattern).
    try {
      await getTurso().execute(`ALTER TABLE push_subs ADD COLUMN owner INTEGER DEFAULT 0`)
    } catch {
      /* column already there */
    }
    await getTurso().execute({
      sql: `INSERT INTO push_subs (endpoint, p256dh, auth, tz, lang, owner, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(endpoint) DO UPDATE
              SET p256dh = excluded.p256dh, auth = excluded.auth, tz = excluded.tz,
                  lang = excluded.lang,
                  owner = CASE WHEN excluded.owner = 1 THEN 1 ELSE push_subs.owner END`,
      args: [endpoint, keys.p256dh, keys.auth, parsed.data.tz, lang, ownerFlag, Date.now()],
    })
    return NextResponse.json({ ok: true, owner: ownerFlag === 1 })
  } catch (err) {
    console.error('POST /api/push/subscribe failed:', err)
    return NextResponse.json({ error: 'db' }, { status: 502 })
  }
}

export async function DELETE(req: NextRequest) {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 })
  }
  const parsed = UnsubSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid payload' }, { status: 400 })
  }
  try {
    await getTurso().execute({
      sql: `DELETE FROM push_subs WHERE endpoint = ?`,
      args: [parsed.data.endpoint],
    })
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('DELETE /api/push/subscribe failed:', err)
    return NextResponse.json({ error: 'db' }, { status: 502 })
  }
}
