'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Activity,
  BellRing,
  CheckCircle2,
  Database,
  Gauge,
  KeyRound,
  ListChecks,
  RefreshCw,
  Server,
  ShieldAlert,
  XCircle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { APP_VERSION } from '@/lib/app-version'
import { enableReminder, disableReminder, isPushSupported } from '@/lib/push'

/**
 * Owner Console — Phase 6 (Day 51–60).
 *
 * Secret-path admin dashboard (/owner — never linked from the hub, noindex).
 * English-only by design: this is an operations tool, not player surface.
 *
 * One data source: GET /api/owner/status?key=… (no-store). The key lives in
 * sessionStorage so the tab forgets it when closed.
 */

const KEY_STORE = 'gz-owner-key'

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

interface UptimeRow {
  ok: boolean
  detail: string | null
  at: number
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

interface OwnerStatus {
  version: string
  dbUp: boolean
  ts: number
  counts: {
    scores: number | null
    referrals: number | null
    pushSubs: number | null
    ownerSubs: number | null
    coinEvents: number | null
    cloudSaves: number | null
    premiumDevices: number | null
    clientLogs: number | null
    errors24h: number | null
    errors7d: number | null
    subs24h: number | null
    plays24h: number | null
    plays7d: number | null
  } | null
  errors?: LogRow[]
  vitals?: LogRow[]
  queue?: LogRow[]
  uptime?: UptimeRow[]
  flags?: FlagRow[]
  flags24h?: number | null
  flags7d?: number | null
}

/* ------------------------------ helpers ------------------------------ */

function ago(ts: number): string {
  const s = Math.max(1, Math.round((Date.now() - ts) / 1000))
  if (s < 60) return `${s}s ago`
  const m = Math.round(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.round(m / 60)
  if (h < 48) return `${h}h ago`
  return `${Math.round(h / 24)}d ago`
}

const nf = new Intl.NumberFormat('en-US')
function n(v: number | null | undefined): string {
  return v === null || v === undefined ? '—' : nf.format(v)
}

/** p-value of a sorted numeric array (nearest-rank). */
function pct(values: number[], p: number): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)
  return sorted[Math.max(0, idx)]
}

const RATING_COLOR: Record<string, string> = {
  good: 'text-emerald-300',
  'needs-improvement': 'text-amber-300',
  poor: 'text-rose-300',
}

const REASON_STYLE: Record<string, string> = {
  'device-jump': 'bg-amber-500/15 text-amber-300',
  'cold-outlier': 'bg-rose-500/15 text-rose-300',
  burst: 'bg-violet-500/15 text-violet-300',
}

/* ------------------------------ small views ------------------------------ */

function Stat({
  label,
  value,
  tone,
  testId,
}: {
  label: string
  value: string
  tone?: 'good' | 'warn' | 'bad'
  testId?: string
}) {
  const color =
    tone === 'good'
      ? 'text-emerald-300'
      : tone === 'warn'
        ? 'text-amber-300'
        : tone === 'bad'
          ? 'text-rose-300'
          : 'text-stone-100'
  return (
    <div className="rounded-xl border border-stone-800 bg-stone-900/60 p-3" data-testid={testId}>
      <div className={`truncate text-lg font-bold tabular-nums ${color}`}>{value}</div>
      <div className="text-[11px] uppercase tracking-wide text-stone-400">{label}</div>
    </div>
  )
}

function Section({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="rounded-2xl border border-stone-800 bg-stone-900/40 p-4">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-stone-300">
        {icon}
        {title}
      </h2>
      {children}
    </section>
  )
}

function LogRows({ rows, withValue }: { rows: LogRow[]; withValue?: boolean }) {
  if (rows.length === 0) {
    return <p className="text-sm text-stone-500">Nothing recorded yet.</p>
  }
  return (
    <ul className="max-h-96 space-y-2 overflow-y-auto pr-1" data-testid="log-rows">
      {rows.map((r) => (
        <li key={r.id} className="rounded-lg border border-stone-800 bg-stone-950/60 p-2.5 text-sm">
          <div className="flex items-baseline justify-between gap-2">
            <span className="min-w-0 flex-1 break-words text-stone-200">{r.message}</span>
            <span className="shrink-0 text-xs text-stone-500">{ago(r.at)}</span>
          </div>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-stone-500">
            {withValue && r.value !== null && (
              <span className={`font-semibold ${RATING_COLOR[r.rating ?? ''] ?? 'text-stone-400'}`}>
                {r.value}
                {r.rating ? ` · ${r.rating}` : ''}
              </span>
            )}
            {r.page && <span>{r.page}</span>}
            {r.device && <span>{r.device}-end</span>}
            {r.version && <span>v{r.version}</span>}
          </div>
          {r.detail && (
            <details className="mt-1">
              <summary className="cursor-pointer text-[11px] text-stone-500 hover:text-stone-300">
                detail
              </summary>
              <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-all rounded bg-stone-900 p-2 text-[10px] leading-snug text-stone-400">
                {r.detail}
              </pre>
            </details>
          )}
        </li>
      ))}
    </ul>
  )
}

/* ------------------------------ dashboard ------------------------------ */

export function OwnerDashboard() {
  const [key, setKey] = useState<string | null>(null)
  const [keyInput, setKeyInput] = useState('')
  const [status, setStatus] = useState<OwnerStatus | null>(null)
  const [loadError, setLoadError] = useState<'none' | 'unauthorized' | 'network' | 'offline'>('none')
  const [loading, setLoading] = useState(false)
  const [serverVersion, setServerVersion] = useState<string | null>(null)
  const [alertsOn, setAlertsOn] = useState<boolean | null>(null)
  const [alertMsg, setAlertMsg] = useState<string | null>(null)
  const keyRef = useRef<string | null>(null)

  /* Restore key from ?key= or sessionStorage (client only) */
  useEffect(() => {
    try {
      const urlKey = new URLSearchParams(window.location.search).get('key')
      const stored = window.sessionStorage.getItem(KEY_STORE)
      const k = urlKey ?? stored
      if (k) {
        setKey(k)
        keyRef.current = k
        if (urlKey) {
          // strip the secret from the URL bar
          window.history.replaceState(null, '', '/owner')
        }
      }
    } catch {
      /* ignore */
    }
  }, [])

  const load = useCallback(async () => {
    const k = keyRef.current
    if (!k) return
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setLoadError('offline')
      return
    }
    setLoading(true)
    try {
      const res = await fetch(`/api/owner/status?key=${encodeURIComponent(k)}`, { cache: 'no-store' })
      if (res.status === 401) {
        setLoadError('unauthorized')
        setStatus(null)
        try {
          window.sessionStorage.removeItem(KEY_STORE)
        } catch {
          /* ignore */
        }
        setKey(null)
        keyRef.current = null
        return
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = (await res.json()) as OwnerStatus
      setStatus(data)
      setLoadError('none')
    } catch {
      setLoadError('network')
    } finally {
      setLoading(false)
    }
  }, [])

  /* Server version check + first load + auto-refresh (60 s, visible only) */
  useEffect(() => {
    if (!key) return
    void load()
    void fetch('/api/version', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { version?: string } | null) => setServerVersion(d?.version ?? null))
      .catch(() => setServerVersion(null))

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load()
    }, 60_000)
    return () => window.clearInterval(timer)
  }, [key, load])

  const unlock = () => {
    const k = keyInput.trim()
    if (!k) return
    try {
      window.sessionStorage.setItem(KEY_STORE, k)
    } catch {
      /* ignore */
    }
    setKey(k)
    keyRef.current = k
    setLoadError('none')
  }

  /* Owner device registration for uptime alerts + weekly digest */
  const toggleAlerts = async () => {
    setAlertMsg(null)
    if (alertsOn) {
      await disableReminder()
      setAlertsOn(false)
      setAlertMsg('Owner alerts disabled on this device.')
      return
    }
    const result = await enableReminder({ owner: true, key: keyRef.current ?? '' })
    if (result === 'on') {
      setAlertsOn(true)
      setAlertMsg('This device will now receive uptime alerts + the Sunday digest.')
    } else if (result === 'denied') {
      setAlertMsg('Notification permission was denied — allow it in browser settings.')
    } else if (result === 'unsupported') {
      setAlertMsg('Web Push is not supported here (or VAPID key missing).')
    } else {
      setAlertMsg('Could not register — check the connection and try again.')
    }
  }

  /* ------------------------------ render: key gate ------------------------------ */

  if (!key) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-stone-950 p-6">
        <div className="w-full max-w-sm rounded-2xl border border-stone-800 bg-stone-900/60 p-6">
          <h1 className="mb-1 flex items-center gap-2 text-xl font-black text-stone-100">
            <KeyRound className="h-5 w-5 text-emerald-400" />
            Owner Console
          </h1>
          <p className="mb-4 text-sm text-stone-400">
            Enter the owner key (<code className="text-stone-300">$OWNER_KEY</code>) to see errors,
            Web Vitals, DB counts and uptime.
          </p>
          <div className="flex gap-2">
            <Input
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && unlock()}
              placeholder="owner key"
              aria-label="Owner key"
            />
            <Button onClick={unlock} className="bg-emerald-500 font-bold text-stone-950 hover:bg-emerald-400">
              Unlock
            </Button>
          </div>
          {loadError === 'unauthorized' && (
            <p role="alert" className="mt-3 text-sm text-rose-300">
              Wrong key — try again.
            </p>
          )}
        </div>
      </main>
    )
  }

  /* ------------------------------ render: dashboard ------------------------------ */

  const c = status?.counts
  const vitalsByMetric = new Map<string, number[]>()
  const vitalsPoor = new Map<string, number>()
  for (const v of status?.vitals ?? []) {
    if (v.value === null) continue
    const arr = vitalsByMetric.get(v.message) ?? []
    arr.push(v.value)
    vitalsByMetric.set(v.message, arr)
    if (v.rating === 'poor') vitalsPoor.set(v.message, (vitalsPoor.get(v.message) ?? 0) + 1)
  }

  return (
    <main className="min-h-screen bg-stone-950 px-4 pb-16 pt-6 text-stone-200 [padding-bottom:max(4rem,env(safe-area-inset-bottom))] sm:px-6">
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        {/* header */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 text-2xl font-black tracking-tight text-stone-50">
            <Server className="h-6 w-6 text-emerald-400" />
            Owner Console
          </h1>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void load()}
              aria-label="Refresh dashboard"
              className="border-stone-700 text-stone-300 hover:bg-stone-800"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </header>

        {/* version + db status line */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            data-testid="db-badge"
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-bold ${
              status?.dbUp ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'
            }`}
          >
            {status?.dbUp ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
            DB {status?.dbUp ? 'up' : 'down'}
          </span>
          <span className="rounded-full bg-stone-800 px-2.5 py-1 text-stone-300">
            page v{APP_VERSION}
            {serverVersion && serverVersion !== APP_VERSION ? ` · server v${serverVersion} — stale page` : ''}
          </span>
          <span className="text-stone-500">auto-refresh 60 s</span>
        </div>

        {/* load errors */}
        {loadError === 'network' && (
          <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200">
            Owner API unreachable (offline or server error) — this page stays usable, retry when back online.
          </p>
        )}
        {loadError === 'offline' && (
          <p role="alert" className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
            You are offline — data shown may be stale.
          </p>
        )}

        {/* top stats */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="plays 24 h" value={n(c?.plays24h)} tone={c?.plays24h ? 'good' : undefined} testId="stat-plays24h" />
          <Stat label="errors 24 h" value={n(c?.errors24h)} tone={(c?.errors24h ?? 0) > 10 ? 'bad' : 'good'} testId="stat-errors24h" />
          <Stat label="push subs" value={n(c?.pushSubs)} testId="stat-subs" />
          <Stat label="owner devices" value={n(c?.ownerSubs)} tone={(c?.ownerSubs ?? 0) === 0 ? 'warn' : 'good'} testId="stat-owner-devices" />
        </div>

        {/* DB counts */}
        <Section icon={<Database className="h-4 w-4 text-emerald-400" />} title="Database rows">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="scores" value={n(c?.scores)} />
            <Stat label="coin events" value={n(c?.coinEvents)} />
            <Stat label="cloud saves" value={n(c?.cloudSaves)} />
            <Stat label="premium devices" value={n(c?.premiumDevices)} />
            <Stat label="referrals" value={n(c?.referrals)} />
            <Stat label="client logs" value={n(c?.clientLogs)} />
            <Stat label="new subs 24 h" value={n(c?.subs24h)} />
            <Stat label="plays 7 d" value={n(c?.plays7d)} />
          </div>
        </Section>

        {/* uptime */}
        <Section icon={<Activity className="h-4 w-4 text-emerald-400" />} title="Uptime probes (daily cron)">
          {status?.uptime && status.uptime.length > 0 ? (
            <ul className="max-h-60 space-y-1.5 overflow-y-auto pr-1" data-testid="uptime-rows">
              {status.uptime.map((u, i) => (
                <li key={`${u.at}-${i}`} className="flex items-start gap-2 text-sm">
                  {u.ok ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  )}
                  <span className="text-stone-400">
                    {u.ok ? 'healthy' : `unhealthy — ${u.detail ?? 'unknown'}`}
                    <span className="ml-2 text-stone-600">{ago(u.at)}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-stone-500">No probes yet — the daily cron records one per day.</p>
          )}
        </Section>

        {/* errors */}
        <Section icon={<ListChecks className="h-4 w-4 text-rose-300" />} title={`Recent player errors (${n(c?.errors7d)} in 7 d)`}>
          <LogRows rows={status?.errors ?? []} />
        </Section>

        {/* web vitals */}
        <Section icon={<Gauge className="h-4 w-4 text-emerald-400" />} title="Web Vitals (per device class)">
          {status?.vitals && status.vitals.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wide text-stone-500">
                    <th className="pb-2 pr-3">Metric</th>
                    <th className="pb-2 pr-3">Samples</th>
                    <th className="pb-2 pr-3">Median</th>
                    <th className="pb-2 pr-3">p75</th>
                    <th className="pb-2">Poor</th>
                  </tr>
                </thead>
                <tbody data-testid="vitals-rows">
                  {[...vitalsByMetric.entries()].map(([metric, values]) => {
                    const poor = vitalsPoor.get(metric) ?? 0
                    return (
                      <tr key={metric} className="border-t border-stone-800">
                        <td className="py-1.5 pr-3 font-semibold text-stone-200">{metric}</td>
                        <td className="py-1.5 pr-3 tabular-nums text-stone-400">{values.length}</td>
                        <td className="py-1.5 pr-3 tabular-nums text-stone-300">{pct(values, 50)}</td>
                        <td className="py-1.5 pr-3 tabular-nums text-stone-300">{pct(values, 75)}</td>
                        <td className="py-1.5 tabular-nums">
                          <span className={poor > 0 ? 'text-rose-300' : 'text-emerald-300'}>{poor}</span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <p className="mt-2 text-[11px] text-stone-500">
                ms for timings, score for CLS · medians across all device classes
              </p>
            </div>
          ) : (
            <p className="text-sm text-stone-500">No vitals collected yet.</p>
          )}
        </Section>

        {/* fairness — anti-cheat #2 shadow flags (Phase 7) */}
        <Section icon={<ShieldAlert className="h-4 w-4 text-amber-300" />} title={`Fairness review — shadow-flagged scores (${n(status?.flags24h)} in 24 h · ${n(status?.flags7d)} in 7 d)`}>
          <p className="mb-3 text-xs text-stone-500">
            Scores statistically far outside their device&apos;s / the game&apos;s distribution.
            Shadow-only: accepted for players, listed here for review — false positives never punish anyone.
          </p>
          {status?.flags && status.flags.length > 0 ? (
            <ul className="max-h-96 space-y-2 overflow-y-auto pr-1" data-testid="flag-rows">
              {status.flags.map((f) => (
                <li key={f.id} className="rounded-lg border border-stone-800 bg-stone-950/60 p-2.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${REASON_STYLE[f.reason] ?? 'bg-stone-800 text-stone-300'}`}
                      >
                        {f.reason}
                      </span>
                      <span className="min-w-0 truncate text-stone-200">
                        {f.player} · {f.game} · {nf.format(f.score)}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs text-stone-500">{ago(f.at)}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-stone-500">
                    <span>device {f.device.slice(0, 8)}…</span>
                    {f.detail && <span>{f.detail}</span>}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-stone-500">Nothing flagged — the board is clean (or traffic is still small).</p>
          )}
        </Section>

        {/* sync queue health */}
        <Section icon={<ListChecks className="h-4 w-4 text-amber-300" />} title="Sync-queue health">
          <LogRows rows={status?.queue ?? []} />
        </Section>

        {/* owner device registration */}
        <Section icon={<BellRing className="h-4 w-4 text-emerald-400" />} title="Owner alerts (uptime + Sunday digest)">
          <p className="mb-3 text-sm text-stone-400">
            Flag <em>this</em> device as the owner&apos;s — the daily uptime cron pushes here when the
            database goes down or player errors spike, and every Sunday you get the plays/coins/errors digest.
          </p>
          <Button
            onClick={() => void toggleAlerts()}
            disabled={!isPushSupported()}
            className="bg-emerald-500 font-bold text-stone-950 hover:bg-emerald-400"
          >
            <BellRing className="h-4 w-4" />
            {alertsOn ? 'Disable owner alerts' : 'Enable owner alerts on this device'}
          </Button>
          {alertMsg && (
            <p role="status" className="mt-2 text-sm text-stone-400">
              {alertMsg}
            </p>
          )}
        </Section>

        <footer className="pb-4 text-center text-xs text-stone-600">
          Game Zone Owner Console · v{APP_VERSION} · $0 stack (Turso + Vercel cron + Web Push)
        </footer>
      </div>
    </main>
  )
}
