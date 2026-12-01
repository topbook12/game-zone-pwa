/**
 * Monthly season API — Phase 7 (v3 Day 61–70).
 *
 * GET /api/season →
 *   { current: "2026-02",
 *     live: [{ game, rows: [{player, device, score}] }],        // top-3 so far this month
 *     seasons: [{ month: "2026-01", games: [{ game, rows }] }]  // last 6 COMPLETED months
 *   }
 *
 * Winners are computed on the fly from the `scores` table (best score per
 * device per game inside the month, then ranked) — no cron, no extra table, $0.
 * Cost control: every response is edge-cached (s-maxage=300) and one month
 * costs ONE SQL query (window functions rank inside the engine).
 */
import { NextResponse } from 'next/server'
import { getTurso } from '@/lib/turso'
import { monthKey, monthStartUtcMs, monthRangeUtcMs, recentMonths } from '@/lib/tournament'

export const runtime = 'nodejs'

const GAMES = ['racing', 'quiz', 'g2048', 'snake', 'parking'] as const

interface PodiumRow {
  player: string
  device: string
  score: number
}

interface GamePodium {
  game: string
  rows: PodiumRow[]
}

interface SeasonPodium {
  month: string
  games: GamePodium[]
}

async function podiumForRange(start: number, end: number): Promise<GamePodium[]> {
  const rs = await getTurso().execute({
    sql: `WITH best AS (
            SELECT game, player, device_id, score,
                   ROW_NUMBER() OVER (
                     PARTITION BY game, device_id
                     ORDER BY score DESC, created_at ASC
                   ) AS rn_dev
            FROM scores
            WHERE created_at >= ? AND created_at < ?
          ),
          ranked AS (
            SELECT game, player, device_id, score,
                   ROW_NUMBER() OVER (
                     PARTITION BY game
                     ORDER BY score DESC, created_at ASC
                   ) AS rn
            FROM best WHERE rn_dev = 1
          )
          SELECT game, player, device_id, score FROM ranked WHERE rn <= 3`,
    args: [start, end],
  })
  const byGame = new Map<string, PodiumRow[]>()
  for (const r of rs.rows) {
    const game = String(r.game)
    const arr = byGame.get(game) ?? []
    arr.push({
      player: String(r.player),
      device: String(r.device_id ?? ''),
      score: Number(r.score),
    })
    byGame.set(game, arr)
  }
  return GAMES.filter((g) => byGame.has(g)).map((game) => ({ game, rows: byGame.get(game)! }))
}

export async function GET() {
  const now = new Date()
  try {
    const current = monthKey(now)
    const liveGames = await podiumForRange(monthStartUtcMs(now), Date.now())
    const seasons: SeasonPodium[] = []
    for (const month of recentMonths(6, now)) {
      const [start, end] = monthRangeUtcMs(month)
      const games = await podiumForRange(start, end)
      if (games.length > 0) seasons.push({ month, games })
    }

    return NextResponse.json(
      { current, live: liveGames, seasons },
      { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } }
    )
  } catch (err) {
    console.error('GET /api/season failed:', err)
    return NextResponse.json(
      { current: monthKey(now), live: [], seasons: [], error: 'db' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } }
    )
  }
}
