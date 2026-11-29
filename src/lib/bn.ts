/**
 * বাংলা সংখ্যা ও localStorage হেল্পার (React 19 useSyncExternalStore ভিত্তিক)
 */

import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { readSettings, useSettings, type Numerals } from '@/lib/settings'

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯']

/** ইংরেজি সংখ্যা → বাংলা সংখ্যা (123 → ১২৩) */
export function toBn(value: number | string): string {
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)])
}

/* ---------------- localStorage external store ---------------- */

const storageListeners = new Set<() => void>()

function subscribeStorage(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined
  storageListeners.add(callback)
  window.addEventListener('storage', callback)
  return () => {
    storageListeners.delete(callback)
    window.removeEventListener('storage', callback)
  }
}

function notifyStorage(): void {
  storageListeners.forEach((listener) => listener())
}

/** localStorage থেকে সংখ্যা পড়া (না থাকলে fallback) */
export function readStoredNumber(key: string, fallback = 0): number {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(key)
    if (raw === null) return fallback
    return Number(raw) || fallback
  } catch {
    return fallback
  }
}

/** localStorage-এ সংখ্যা সেভ + সাবস্ক্রাইবারদের নোটিফাই */
export function writeStoredNumber(key: string, value: number): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key, String(value))
    notifyStorage()
  } catch {
    /* স্টোরেজ ফুল/ব্লকড হলে চুপচাপ পাস */
  }
}

/** কম্পোনেন্টে প্রতিক্রিয়াশীলভাবে সংখ্যা পড়া — SSR-এ fallback ফেরত দেয় (হাইড্রেশন নিরাপদ) */
export function useStoredNumber(key: string, fallback = 0): number {
  return useSyncExternalStore(
    subscribeStorage,
    () => readStoredNumber(key, fallback),
    () => fallback
  )
}

/* ---------------- Phase 5 — Bangla-numerals score display ---------------- */

/**
 * Hydration gate. Until the first `useNumFmt()` consumer mounts, every
 * render must show Latin digits (that is what the server rendered —
 * a mismatch would crash hydration). After mount the gate opens and
 * plain `formatNum()` reads the live setting directly, so any component
 * that re-renders (games subscribe via useSettings / useNumFmt) shows
 * the player's chosen digits immediately.
 */
let hydrated = false

/**
 * Format a number for display, honouring the numerals mode:
 *  - 'en' → "12,345"  (Latin digits, en-US grouping)
 *  - 'bn' → "১২,৩৪৫"  (Bangla digits — the ৳-style score mode)
 *
 * Non-numeric strings pass through untouched.
 */
export function formatNumWith(mode: Numerals, value: number | string): string {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return String(value)
  if (mode === 'bn') {
    try {
      return n.toLocaleString('bn-BD-u-nu-beng')
    } catch {
      return toBn(n.toLocaleString('en-US'))
    }
  }
  return n.toLocaleString('en-US')
}

/** Current render mode — Latin digits until the app has hydrated. */
export function readNumerals(): Numerals {
  return hydrated ? readSettings().numerals : 'en'
}

/** Convenience wrapper over the current render mode (refs / callbacks). */
export function formatNum(value: number | string): string {
  return formatNumWith(readNumerals(), value)
}

/**
 * Reactive formatter for React render paths — SSR/hydration always renders
 * Latin digits first (never a hydration mismatch), then flips to the
 * player's mode on the post-mount store resync. The mount also opens the
 * hydration gate for plain `formatNum()` callers. Subscribes to the
 * settings store, so flipping the toggle re-renders the calling component.
 */
export function useNumFmt(): (value: number | string) => string {
  const numerals = useSettings().numerals
  useEffect(() => {
    hydrated = true
  }, [])
  return useCallback((v: number | string) => formatNumWith(numerals, v), [numerals])
}
