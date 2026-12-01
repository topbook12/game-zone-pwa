/**
 * Monthly season client (Phase 7, v3 Day 61–70).
 *
 * Reads /api/season (edge-cached 5 min server-side) and mirrors the response
 * into localStorage so the Hall of Fame works fully offline. Badge detection
 * ("my podium finishes") is a pure client-side filter on device id — zero
 * server cost per player.
 */

import { getDeviceId, type GameId } from '@/lib/leaderboard'

const CACHE_KEY = 'gz-season-cache'

export interface PodiumRow {
  player: string
  device: string
  score: number
}

export interface GamePodium {
  game: GameId
  rows: PodiumRow[]
}

export interface SeasonPodium {
  month: string
  games: GamePodium[]
}

export interface SeasonData {
  current: string
  live: GamePodium[]
  seasons: SeasonPodium[]
}

export interface SeasonCache {
  data: SeasonData | null
  ts: number
  stale: boolean
}

export async function fetchSeason(): Promise<SeasonCache> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return readCache()
  }
  try {
    const res = await fetch('/api/season')
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = (await res.json()) as SeasonData
    const cache: SeasonCache = { data, ts: Date.now(), stale: false }
    try {
      window.localStorage.setItem(CACHE_KEY, JSON.stringify(cache))
    } catch {
      /* ignore */
    }
    return cache
  } catch {
    return readCache()
  }
}

function readCache(): SeasonCache {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as SeasonCache
      return { ...parsed, stale: true }
    }
  } catch {
    /* ignore */
  }
  return { data: null, ts: 0, stale: true }
}

/**
 * All podium finishes (rank 1-3) for THIS device across completed seasons,
 * plus the current live month. One badge per (month, game, rank).
 */
export interface MyBadge {
  month: string
  game: GameId
  rank: number
  score: number
  live: boolean
}

export function myBadges(data: SeasonData | null): MyBadge[] {
  if (!data) return []
  const device = getDeviceId()
  const out: MyBadge[] = []
  for (const season of data.seasons ?? []) {
    for (const g of season.games) {
      g.rows.forEach((r, i) => {
        if (r.device === device) out.push({ month: season.month, game: g.game, rank: i + 1, score: r.score, live: false })
      })
    }
  }
  for (const g of data.live ?? []) {
    g.rows.forEach((r, i) => {
      if (r.device === device) out.push({ month: data.current, game: g.game, rank: i + 1, score: r.score, live: true })
    })
  }
  return out.sort((a, b) => (a.month < b.month ? 1 : a.month > b.month ? -1 : a.game.localeCompare(b.game)))
}
