'use client'

/**
 * Hall of Fame — Phase 7 (v3 Day 61–70).
 *
 * Monthly season winners (top-3 per game): the running month shows live
 * standings, completed months are frozen history. Reads through the local
 * cache when offline (like the leaderboard). Opened from the leaderboard
 * dialog — one extra tap from the hub, no new hub chrome.
 */

import { useEffect, useState } from 'react'
import { Landmark, RefreshCw } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { fetchSeason, myBadges, type SeasonCache, type GamePodium } from '@/lib/season'
import { getDeviceId } from '@/lib/leaderboard'
import { useI18n } from '@/lib/i18n'
import { formatNum } from '@/lib/bn'
import { monthLabel } from '@/lib/tournament'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const GAME_EMOJI: Record<string, string> = {
  racing: '🏎️',
  quiz: '🧠',
  g2048: '🎯',
  snake: '🐍',
  parking: '🅿️',
}

const medalFor = (rank: number) => (rank === 1 ? '🥇' : rank === 2 ? '🥈' : '🥉')

function PodiumBlock({ podium, youDevice, liveLabel }: { podium: GamePodium; youDevice: string; liveLabel: string }) {
  const { t } = useI18n()
  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-2.5">
      <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-zinc-300">
        <span>
          <span aria-hidden="true">{GAME_EMOJI[podium.game] ?? '🎮'}</span>{' '}
          {t.hub[`${podium.game}Title` as const]}
        </span>
        {liveLabel && <span className="text-[10px] font-semibold text-amber-300/80">{liveLabel}</span>}
      </div>
      <ol className="flex flex-col gap-1">
        {podium.rows.map((row, i) => {
          const isYou = row.device === youDevice
          return (
            <li
              key={`${row.device}-${i}`}
              className={`flex items-center gap-2 rounded-lg px-2 py-1 text-sm ${
                isYou ? 'bg-amber-500/10 font-bold text-amber-300' : 'text-zinc-300'
              }`}
            >
              <span className="w-7 shrink-0 text-center" aria-hidden="true">
                {medalFor(i + 1)}
              </span>
              <span className="min-w-0 flex-1 truncate">{row.player}</span>
              <span className="shrink-0 text-xs text-zinc-400">{formatNum(row.score)}</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export function HallOfFame({ open, onOpenChange }: Props) {
  const { t } = useI18n()
  const [cache, setCache] = useState<SeasonCache | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [youDevice, setYouDevice] = useState('')

  useEffect(() => {
    if (!open) return
    const id = window.setTimeout(() => setYouDevice(getDeviceId()), 0)
    return () => window.clearTimeout(id)
  }, [open])

  useEffect(() => {
    if (!open) return
    let cancelled = false
    fetchSeason().then((c) => {
      if (!cancelled) setCache(c)
    })
    return () => {
      cancelled = true
    }
  }, [open, reloadKey])

  const badges = myBadges(cache?.data ?? null)
  const pastCount = badges.filter((b) => !b.live).length

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md border-zinc-800 bg-stone-950 text-zinc-100 sm:rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-extrabold">
            <Landmark className="h-5 w-5 text-amber-400" />
            {t.board.hofTitle}
          </DialogTitle>
          <DialogDescription className="text-xs text-zinc-400">{t.board.hofDesc}</DialogDescription>
        </DialogHeader>

        <div className="flex max-h-[62dvh] flex-col gap-3 overflow-y-auto pr-1 [scrollbar-width:thin]">
          {badges.length > 0 && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                {t.profile.seasonTitle} · {formatNum(pastCount)}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {badges.map((b) => (
                  <span
                    key={`${b.month}-${b.game}-${b.rank}`}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                      b.live
                        ? 'border-amber-400/40 bg-amber-500/10 text-amber-200/90'
                        : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {medalFor(b.rank)} {t.hub[`${b.game}Title` as const]} · {monthLabel(b.month)}
                    {b.live ? ' ⏳' : ''}
                  </span>
                ))}
              </div>
            </div>
          )}

          {!cache ? (
            <div className="flex flex-col gap-2 py-2">
              {[...Array(4)].map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-xl bg-zinc-800" />
              ))}
            </div>
          ) : (
            <>
              {cache.data && cache.data.live.length > 0 && (
                <section>
                  <h3 className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    {t.board.hofLive} · {monthLabel(cache.data.current)}
                  </h3>
                  <div className="flex flex-col gap-2">
                    {cache.data.live.map((p) => (
                      <PodiumBlock key={p.game} podium={p} youDevice={youDevice} liveLabel={t.board.hofLiveTag} />
                    ))}
                  </div>
                </section>
              )}

              {cache.data && cache.data.seasons.length > 0 && (
                <section>
                  <h3 className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    {t.board.hofPast}
                  </h3>
                  <div className="flex flex-col gap-3">
                    {cache.data.seasons.map((season) => (
                      <div key={season.month} className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-2.5">
                        <h4 className="mb-1.5 text-xs font-black text-zinc-300">{monthLabel(season.month)}</h4>
                        <div className="flex flex-col gap-2">
                          {season.games.map((p) => (
                            <PodiumBlock key={p.game} podium={p} youDevice={youDevice} liveLabel="" />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {(!cache.data || (cache.data.live.length === 0 && cache.data.seasons.length === 0)) && (
                <p className="py-6 text-center text-sm text-zinc-400">{t.board.hofEmpty}</p>
              )}
              {cache.stale && <p className="text-center text-[10px] text-zinc-500">{t.board.stale}</p>}
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          className="mx-auto flex items-center gap-1.5 text-xs text-zinc-400 hover:text-amber-300"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {t.board.refresh}
        </button>
      </DialogContent>
    </Dialog>
  )
}
