/**
 * Tiny observability agent — Phase 6 (Day 51–60).
 *
 * Catches client-side problems before players report them:
 *  1. `window.onerror` + `unhandledrejection`  → kind 'error'
 *  2. Web Vitals (LCP/INP/CLS/TTFB/FCP)        → kind 'vitals'
 *  3. Manual signals (sync-queue health etc.)  → kind 'queue'
 *
 * Everything funnels into one POST /api/log → Turso `client_logs`.
 * No third-party service, $0 cost, ~1 KB of code on the wire.
 *
 * Hard rules (this agent must NEVER be the source of a problem):
 *  - never throws, never re-reports its own failures
 *  - rate-limited per session (burst + total + per-message dedupe)
 *  - sendBeacon first (survives tab close), fetch keepalive fallback
 */
import { onCLS, onFCP, onINP, onLCP, onTTFB, type Metric } from 'web-vitals'
import { APP_VERSION } from '@/lib/app-version'

export type LogKind = 'error' | 'vitals' | 'queue'

export interface LogPayload {
  kind: LogKind
  /** error message / metric name / event name */
  message: string
  /** vitals value (ms, score) */
  value?: number
  /** vitals rating: 'good' | 'needs-improvement' | 'poor' */
  rating?: string
  /** error stack / extra JSON string */
  detail?: string
  page: string
  device: 'low' | 'mid' | 'high'
  version: string
  session: string
  ts: number
}

/* ------------------------------ budget ------------------------------ */

const MAX_SENDS = 12 // hard cap per page session
const MIN_GAP_MS = 2_000 // no bursts
const MAX_PER_MESSAGE = 3 // same message max 3 times
const MSG_MAX = 600
const DETAIL_MAX = 1_600

let sent = 0
let lastSend = 0
const seen = new Map<string, number>()

/* ------------------------------ helpers ------------------------------ */

/** Cheap honest device tier: RAM (Android) → CPU cores. */
export function deviceClass(): 'low' | 'mid' | 'high' {
  if (typeof navigator === 'undefined') return 'mid'
  const nav = navigator as Navigator & { deviceMemory?: number }
  const mem = nav.deviceMemory ?? 0 // GB, Chromium/Android only
  const cores = nav.hardwareConcurrency ?? 4
  if ((mem && mem <= 2) || cores <= 4) return 'low'
  if (cores <= 8) return 'mid'
  return 'high'
}

function sessionId(): string {
  return (
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10)
  )
}

const SESSION = sessionId()

function clip(s: unknown, max: number): string {
  return String(s ?? '').slice(0, max)
}

function build(kind: LogKind, message: string, extra?: Partial<LogPayload>): LogPayload {
  return {
    kind,
    message: clip(message, MSG_MAX),
    value: extra?.value,
    rating: extra?.rating,
    detail: extra?.detail ? clip(extra.detail, DETAIL_MAX) : undefined,
    page: typeof location !== 'undefined' ? location.pathname : '/',
    device: deviceClass(),
    version: APP_VERSION,
    session: SESSION,
    ts: Date.now(),
  }
}

/** Actual network write — fetch keepalive on visible pages, beacon otherwise
 *  and as fallback. All failures swallowed by design. */
function transmit(p: LogPayload): void {
  try {
    const body = JSON.stringify(p)
    const blob = new Blob([body], { type: 'application/json' })
    const beacon = () => {
      try {
        if (typeof navigator !== 'undefined' && 'sendBeacon' in navigator) {
          if (navigator.sendBeacon('/api/log', blob)) return true
        }
      } catch {
        /* fall through */
      }
      return false
    }
    // Visible page → fetch keepalive first (reliable, cancellable); the
    // beacon only covers the page-gone-dark case and fetch failures.
    const dark = typeof document === 'undefined' || document.visibilityState !== 'visible'
    if (dark && beacon()) return
    void fetch('/api/log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {
      beacon()
    })
  } catch {
    /* never propagate */
  }
}

/* Deferred queue: a one-shot error must NEVER be lost to burst pacing —
 * gap-blocked payloads wait here and flush when the gap expires. */
const pending: LogPayload[] = []
let flushTimer: ReturnType<typeof setTimeout> | null = null

function flushPending(): void {
  flushTimer = null
  const due = pending.splice(0, Math.max(0, MAX_SENDS - sent))
  for (const p of due) {
    if (sent >= MAX_SENDS) break
    lastSend = Date.now()
    sent += 1
    transmit(p)
  }
}

/** Budgeted + paced fire-and-forget send. `urgent` = one-shot vitals. */
function send(p: LogPayload, urgent = false): void {
  if (sent >= MAX_SENDS) return
  const now = Date.now()
  // Vitals are one-shot per page (≤5 total) — they skip the burst gap;
  // errors/queue events keep the 2 s pacing but DEFER, never drop.
  if (!urgent && now - lastSend < MIN_GAP_MS && sent > 0) {
    if (pending.length < 8) pending.push(p)
    if (flushTimer === null) {
      flushTimer = setTimeout(flushPending, MIN_GAP_MS - (now - lastSend) + 50)
    }
    return
  }
  lastSend = now
  sent += 1
  transmit(p)
}

/** Throttled manual signal (queue health, custom events). */
export function reportEvent(
  message: string,
  detail?: Record<string, unknown>,
  kind: LogKind = 'queue'
): void {
  try {
    const key = `${kind}:${clip(message, 120)}`
    const n = seen.get(key) ?? 0
    if (n >= MAX_PER_MESSAGE) return
    seen.set(key, n + 1)
    send(build(kind, message, detail ? { detail: JSON.stringify(detail) } : undefined))
  } catch {
    /* ignore */
  }
}

/* ------------------------------ errors ------------------------------ */

function errorFromReason(reason: unknown): { message: string; detail?: string } {
  if (reason instanceof Error) {
    return { message: reason.message || 'Unhandled rejection', detail: reason.stack }
  }
  if (typeof reason === 'string' && reason) return { message: reason }
  try {
    return { message: 'Unhandled rejection', detail: JSON.stringify(reason) }
  } catch {
    return { message: 'Unhandled rejection (non-serializable)' }
  }
}

function reportError(message: string, detail?: string): void {
  const key = `error:${clip(message, 120)}`
  const n = seen.get(key) ?? 0
  if (n >= MAX_PER_MESSAGE) return
  seen.set(key, n + 1)
  send(build('error', message, { detail }))
}

/* ------------------------------ vitals ------------------------------ */

/** Vitals map straight through — one POST per metric per page. */
function onVital(m: Metric): void {
  send(
    build('vitals', m.name, { value: Math.round(m.value * 100) / 100, rating: m.rating }),
    true
  )
}

/* ------------------------------ installer ------------------------------ */

/**
 * Wire once at app start (PwaRegister). Returns a cleanup fn.
 * SSR-safe: everything here only runs in the browser.
 */
export function initObserver(): () => void {
  if (typeof window === 'undefined') return () => undefined

  const onError = (e: ErrorEvent) => {
    // Resource-load failures have no Error object and are already visible in
    // the network tab — skip them, keep genuine uncaught exceptions.
    if (!e.error && !e.message) return
    reportError(e.message || 'Uncaught error', e.error?.stack)
  }
  const onRejection = (e: PromiseRejectionEvent) => {
    const { message, detail } = errorFromReason(e.reason)
    reportError(message, detail)
  }

  // Capture phase: these events target window itself, and capture listeners
  // run before any bubble-phase listener (dev overlays, error polyfills) can
  // stopImmediatePropagation() them away.
  window.addEventListener('error', onError, true)
  window.addEventListener('unhandledrejection', onRejection, true)

  try {
    onCLS(onVital)
    onINP(onVital)
    onLCP(onVital)
    onTTFB(onVital)
    onFCP(onVital)
  } catch {
    /* vitals unsupported — errors still flow */
  }

  return () => {
    window.removeEventListener('error', onError, true)
    window.removeEventListener('unhandledrejection', onRejection, true)
  }
}
