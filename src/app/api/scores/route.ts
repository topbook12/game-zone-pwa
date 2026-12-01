/**
 * Global leaderboard API — the ONLY score endpoint the app needs.
 *
 * GET  /api/scores?game=racing&limit=10&period=all|weekly[&cat=bd]
 *      → top scores (edge-cached). `weekly` = since Monday 00:00 UTC.
 *      `cat` filters quiz per-category leaderboards (Phase 7).
 * POST /api/scores { game, player, score, deviceId, ts?, cat? } → insert + rank
 *
 * Cost notes:
 *  - GET responses carry `s-maxage=30, stale-while-revalidate=120` so Vercel's
 *    edge cache absorbs almost all reads — Turso free tier is never stressed.
 *  - POST writes are a couple of tiny INSERTs (µs-scale, ~zero cost on Turso).
 *
 * Anti-cheat pass #1 (Phase 3):
 *  - Per-game plausibility cap → 422 and the score is dropped.
 *  - Per-device+game rate floor for LIVE submissions → 429.
 *
 * Anti-cheat pass #2 (Phase 7, Day 61–70) — SHADOW flags, never rejects:
 *  - device-jump:     score dwarfs the device's own score distribution
 *  - cold-outlier:    score far outside the game's global distribution on a
 *                     device we have never seen before
 *  - burst:           ≥5 rows for one device inside 60 s (bot-like posting)
 *  Flags land in `score_flags` for the owner's review list — the score itself
 *  is still accepted, so a real player is never punished by a false positive.
 */
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getTurso } from '@/lib/turso'
import { weekStartUtcMs } from '@/lib/tournament'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const GAMES = ['racing', 'quiz', 'g2048', 'snake', 'parking'] as const
type GameId = (typeof GAMES)[number]

const QUIZ_CATS = ['gk', 'science', 'history', 'geography', 'sports', 'tech', 'movies', 'bd', 'math', 'mixed'] as const

/** Highest score a legitimate single run can plausibly produce. */
const MAX_SCORE: Record<GameId, number> = {
  racing: 250_000,
  quiz: 20_000,
  g2048: 150_000,
  snake: 25_000,
  parking: 10_000, // solved×100 + stars×10 across 60 levels
}

/** Minimum ms between two LIVE posts of the same device for the same game. */
const MIN_INTERVAL_MS = 8_000

const SubmitSchema = z.object({
  game: z.enum(GAMES),
  player: z.string().min(1).max(24),
  score: z.number().int().min(0).max(10_000_000),
  deviceId: z.string().min(8).max(64),
  ts: z.number().int().optional(),
  cat: z.enum(QUIZ_CATS).optional(),
})

/* ------------------------------ schema ------------------------------ */

let schemaReady: Promise<void> | null = null

/** Phase 7 migrations: quiz `cat` column + shadow-flag table. Idempotent. */
function ensureScoresSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      const db = getTurso()
      try {
        await db.execute(`ALTER TABLE scores ADD COLUMN cat TEXT`)
      } catch {
        /* column already exists */
      }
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
    })()
    schemaReady.catch(() => {
      schemaReady = null
    })
  }
  return schemaReady
}

/* ------------------------------ helpers ------------------------------ */

function sanitizeName(raw: string): string {
  const cleaned = raw
    .replace(/[^\p{L}\p{N} ._-]/gu, '')
    .trim()
    .slice(0, 16)
  return cleaned.length > 0 ? cleaned : 'Player'
}

interface DistStats {
  n: number
  avg: number
  sigma: number
  max: number
}

/** COUNT/AVG/σ/MAX in one query — σ from E[x²]−E[x]². */
async function distribution(where: string, args: (string | number)[]): Promise<DistStats> {
  const rs = await getTurso().execute({
    sql: `SELECT COUNT(*) AS n, AVG(score) AS avg, AVG(score * score) AS avg2, MAX(score) AS mx
          FROM scores WHERE ${where}`,
    args,
  })
  const r = rs.rows[0] ?? {}
  const n = Number(r.n ?? 0)
  const avg = Number(r.avg ?? 0)
  const avg2 = Number(r.avg2 ?? 0)
  const sigma = Math.sqrt(Math.max(0, avg2 - avg * avg))
  return { n, avg, sigma, max: Number(r.mx ?? 0) }
}

/* Global per-game distribution cache (10 min) — one query amortized across POSTs */
const globalCache = new Map<GameId, { stats: DistStats; at: number }>()
const GLOBAL_TTL_MS = 10 * 60_000

async function globalStats(game: GameId): Promise<DistStats> {
  const hit = globalCache.get(game)
  if (hit && Date.now() - hit.at < GLOBAL_TTL_MS) return hit.stats
  const stats = await distribution('game = ?', [game])
  globalCache.set(game, { stats, at: Date.now() })
  return stats
}

interface FlagDraft {
  reason: string
  detail: string
}

/** Shadow-flag detectors — pure reads, one write only if something fires. */
async function detectOutliers(
  game: GameId,
  deviceId: string,
  player: string,
  score: number,
  live: boolean,
  now: number
): Promise<FlagDraft[]> {
  const flags: FlagDraft[] = []

  // (a) the device's own distribution — needs a history to be meaningful
  try {
    const dev = await distribution('device_id = ? AND game = ?', [deviceId, game])
    if (dev.n >= 5 && dev.max > 0 && dev.sigma > 1 && score > 2 * dev.max && score > dev.avg + 4 * dev.sigma) {
      flags.push({
        reason: 'device-jump',
        detail: `n=${dev.n} avg=${dev.avg.toFixed(0)} σ=${dev.sigma.toFixed(0)} max=${dev.max} → ${score}`,
      })
    }
  } catch {
    /* stats unavailable — skip silently */
  }

  // (b) global distribution outlier on an unknown device
  if (flags.length === 0) {
    try {
      const g = await globalStats(game)
      if (g.n >= 20 && g.sigma > 10 && score > g.avg + 6 * g.sigma) {
        const dev = await distribution('device_id = ? AND game = ?', [deviceId, game])
        if (dev.n < 5) {
          flags.push({
            reason: 'cold-outlier',
            detail: `global n=${g.n} avg=${g.avg.toFixed(0)} σ=${g.sigma.toFixed(0)} → ${score} on fresh device (${dev.n} rows)`,
          })
        }
      }
    } catch {
      /* skip silently */
    }
  }

  // (c) burst posting — 5+ rows for one device inside 60 s (live submissions only)
  if (live && flags.length === 0) {
    try {
      const rs = await getTurso().execute({
        sql: `SELECT COUNT(*) AS n FROM scores WHERE device_id = ? AND created_at >= ?`,
        args: [deviceId, now - 60_000],
      })
      if (Number(rs.rows[0]?.n ?? 0) >= 5) {
        flags.push({ reason: 'burst', detail: '≥5 rows from one device in 60 s' })
      }
    } catch {
      /* skip silently */
    }
  }

  // persist flags (one tiny INSERT per flag — shadow, never rejects)
  if (flags.length > 0) {
    try {
      for (const f of flags) {
        await getTurso().execute({
          sql: `INSERT INTO score_flags (game, player, device_id, score, reason, detail, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
          args: [game, player, deviceId, score, f.reason, f.detail.slice(0, 300), now],
        })
      }
    } catch (err) {
      console.error('score_flags insert failed:', err)
    }
  }
  return flags
}

/* ------------------------------ GET ------------------------------ */

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const game = (searchParams.get('game') ?? 'racing') as GameId
  if (!GAMES.includes(game)) {
    return NextResponse.json({ error: 'invalid game' }, { status: 400 })
  }
  const limit = Math.min(Math.max(Number(searchParams.get('limit')) || 10, 1), 50)
  const period = searchParams.get('period') === 'weekly' ? 'weekly' : 'all'
  const cat = searchParams.get('cat')

  try {
    const since = period === 'weekly' ? weekStartUtcMs() : 0
    const args: (string | number)[] = [game, since]
    let catClause = ''
    if (cat && QUIZ_CATS.includes(cat as (typeof QUIZ_CATS)[number])) {
      catClause = ' AND cat = ?'
      args.push(cat)
    }
    args.push(limit)
    const rs = await getTurso().execute({
      sql: `SELECT player, score, created_at, device_id
            FROM scores
            WHERE game = ? AND created_at >= ?${catClause}
            ORDER BY score DESC, created_at ASC
            LIMIT ?`,
      args,
    })
    const scores = rs.rows.map((r) => ({
      player: String(r.player),
      score: Number(r.score),
      at: Number(r.created_at),
      device: String(r.device_id ?? ''),
    }))
    return NextResponse.json(
      { game, period, scores },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
        },
      }
    )
  } catch (err) {
    console.error('GET /api/scores failed:', err)
    return NextResponse.json({ game, scores: [], error: 'db' }, { status: 502 })
  }
}

/* ------------------------------ POST ------------------------------ */

export async function POST(req: NextRequest) {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 })
  }

  const parsed = SubmitSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid payload' }, { status: 400 })
  }
  const { game, score, deviceId, ts } = parsed.data
  const cat = game === 'quiz' ? parsed.data.cat : undefined
  const player = sanitizeName(parsed.data.player)

  // --- Anti-cheat #1a: plausibility cap --------------------------------
  if (score > MAX_SCORE[game]) {
    return NextResponse.json({ error: 'cap' }, { status: 422 })
  }

  // --- Anti-cheat #1b: live play-speed floor ----------------------------
  // A submission is "live" when its client ts is fresh (within 5 min).
  // Anything older arrives from the offline queue and is always allowed.
  const now = Date.now()
  const live = typeof ts !== 'number' || (ts <= now + 60_000 && now - ts < 5 * 60_000)
  if (live) {
    try {
      const lastRs = await getTurso().execute({
        sql: `SELECT MAX(created_at) AS last FROM scores WHERE device_id = ? AND game = ?`,
        args: [deviceId, game],
      })
      const last = Number(lastRs.rows[0]?.last ?? 0)
      if (last > 0 && now - last < MIN_INTERVAL_MS) {
        return NextResponse.json({ error: 'rate' }, { status: 429 })
      }
    } catch (err) {
      console.error('POST /api/scores rate-check failed:', err)
      // DB hiccup — fall through and accept rather than punish a real player
    }
  }

  try {
    await ensureScoresSchema()
    const db = getTurso()
    await db.execute({
      sql: `INSERT INTO scores (game, player, device_id, score, created_at, cat)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [game, player, deviceId, score, now, cat ?? null],
    })
    const rankRs = await db.execute({
      sql: `SELECT COUNT(*) + 1 AS rank FROM scores WHERE game = ? AND score > ?`,
      args: [game, score],
    })
    const bestRs = await db.execute({
      sql: `SELECT MAX(score) AS best FROM scores WHERE game = ? AND device_id = ?`,
      args: [deviceId, game],
    })
    const rank = Number(rankRs.rows[0]?.rank ?? 1)
    const best = Number(bestRs.rows[0]?.best ?? score)

    // --- Anti-cheat #2: shadow flags (score already accepted; response unchanged)
    void detectOutliers(game, deviceId, player, score, live, now).catch(() => undefined)

    return NextResponse.json({ ok: true, rank, best })
  } catch (err) {
    console.error('POST /api/scores failed:', err)
    return NextResponse.json({ error: 'db' }, { status: 502 })
  }
}
