'use client'

/**
 * Settings Center (Phase 2, Day 16–17) — one dialog, every game:
 * sound, vibration, data-saver (low graphics), language, reset progress.
 * State lives in `src/lib/settings.ts`; games read it live.
 */

import { useCallback, useEffect, useState } from 'react'
import {
  Database,
  Eraser,
  Hash,
  Languages,
  Leaf,
  Settings,
  Volume2,
  Vibrate,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { fmt, getLang, setLang, useI18n, type Lang } from '@/lib/i18n'
import { resetProgress, updateSettings, useSettings, type Numerals } from '@/lib/settings'
import { formatNum } from '@/lib/bn'

/** Gear trigger for the hub header. */
export function SettingsButton() {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        size="sm"
        variant="outline"
        onClick={() => setOpen(true)}
        className="border-zinc-700 bg-zinc-900 px-2.5 text-zinc-300 hover:bg-zinc-800 hover:text-amber-300"
        aria-label={t.settings.open}
      >
        <Settings className="h-4 w-4" aria-hidden="true" />
        <span className="hidden sm:inline">{t.settings.title}</span>
      </Button>
      <SettingsDialog open={open} onOpenChange={setOpen} />
    </>
  )
}

export function SettingsDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  const { t } = useI18n()
  const settings = useSettings()
  const lang = getLang()
  const [confirmOpen, setConfirmOpen] = useState(false)

  const langOptions: { id: Lang; label: string }[] = [
    { id: 'en', label: 'EN' },
    { id: 'bn', label: 'বাংলা' },
  ]

  const handleReset = () => {
    resetProgress()
    setConfirmOpen(false)
    onOpenChange(false)
    toast.success(t.settings.resetDone)
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-sm rounded-2xl border-zinc-800 bg-stone-900 p-0 text-zinc-100">
          <DialogHeader className="px-5 pb-1 pt-5 text-left">
            <DialogTitle className="text-lg font-extrabold">{t.settings.title}</DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-zinc-400">
              {t.settings.desc}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-1 px-3 pb-5">
            {/* Sound */}
            <Row
              icon={<Volume2 className="h-4 w-4" aria-hidden="true" />}
              label={t.settings.sound}
              desc={t.settings.soundDesc}
            >
              <Switch
                checked={settings.sound}
                onCheckedChange={(v) => updateSettings({ sound: v })}
                aria-label={t.settings.sound}
              />
            </Row>

            {/* Haptics */}
            <Row
              icon={<Vibrate className="h-4 w-4" aria-hidden="true" />}
              label={t.settings.haptics}
              desc={t.settings.hapticsDesc}
            >
              <Switch
                checked={settings.haptics}
                onCheckedChange={(v) => updateSettings({ haptics: v })}
                aria-label={t.settings.haptics}
              />
            </Row>

            {/* Data saver */}
            <Row
              icon={<Leaf className="h-4 w-4" aria-hidden="true" />}
              label={t.settings.dataSaver}
              desc={t.settings.dataSaverDesc}
            >
              <Switch
                checked={settings.dataSaver}
                onCheckedChange={(v) => updateSettings({ dataSaver: v })}
                aria-label={t.settings.dataSaver}
              />
            </Row>

            {/* Language */}
            <Row
              icon={<Languages className="h-4 w-4" aria-hidden="true" />}
              label={t.settings.language}
              desc={null}
            >
              <div
                className="flex items-center overflow-hidden rounded-lg border border-zinc-700 bg-zinc-950"
                role="group"
                aria-label={t.settings.language}
              >
                {langOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLang(opt.id)}
                    aria-pressed={lang === opt.id}
                    className={`min-h-9 px-3 text-xs font-bold transition ${
                      lang === opt.id
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </Row>

            {/* Bangla numerals (Phase 5): score digits mode — 123 or ১২৩ */}
            <Row
              icon={<Hash className="h-4 w-4" aria-hidden="true" />}
              label={t.settings.numerals}
              desc={t.settings.numeralsDesc}
            >
              <div
                className="flex items-center overflow-hidden rounded-lg border border-zinc-700 bg-zinc-950"
                role="group"
                aria-label={t.settings.numerals}
              >
                {(
                  [
                    { id: 'en' as Numerals, label: '123' },
                    { id: 'bn' as Numerals, label: '১২৩' },
                  ]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateSettings({ numerals: opt.id })}
                    aria-pressed={settings.numerals === opt.id}
                    className={`min-h-9 px-3 text-xs font-bold transition ${
                      settings.numerals === opt.id
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </Row>

            {/* Storage manager (Phase 4): usage + clear-cache, scores safe */}
            <StorageSection />

            {/* Reset progress */}
            <div className="mt-2 rounded-xl border border-red-500/25 bg-red-500/5 p-3">
              <div className="flex items-center gap-2 text-sm font-bold text-red-300">
                <Eraser className="h-4 w-4 shrink-0" aria-hidden="true" />
                {t.settings.reset}
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">{t.settings.resetDesc}</p>
              <Button
                variant="outline"
                onClick={() => setConfirmOpen(true)}
                className="mt-2.5 min-h-10 w-full border-red-500/40 bg-transparent text-xs font-bold text-red-300 hover:bg-red-500/15 hover:text-red-200"
              >
                {t.settings.reset}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent className="max-w-sm rounded-2xl border-zinc-800 bg-stone-900 text-zinc-100">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-extrabold text-red-300">
              {t.settings.resetConfirmTitle}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-relaxed text-zinc-400">
              {t.settings.resetConfirmDesc}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800">
              {t.settings.resetCancel}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleReset}
              className="bg-red-600 font-bold text-white hover:bg-red-500"
            >
              {t.settings.resetConfirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function Row({
  icon,
  label,
  desc,
  children,
}: {
  icon: React.ReactNode
  label: string
  desc: string | null
  children: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl px-2 py-2.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-amber-300">
          {icon}
        </span>
        <div className="min-w-0">
          <div className="text-sm font-bold text-zinc-100">{label}</div>
          {desc && <div className="text-[11px] leading-snug text-zinc-400">{desc}</div>}
        </div>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

/** Bytes → human size (EN units in both languages — universal on phones).
 *  Digits follow the Bangla-numerals setting (Phase 5). */
function fmtBytes(b: number): string {
  if (!Number.isFinite(b) || b < 0) return '—'
  if (b < 1024) return `${formatNum(b)} B`
  if (b < 1024 * 1024) return `${formatNum(Math.round(b / 1024))} KB`
  return `${formatNum(Number((b / (1024 * 1024)).toFixed(1)))} MB`
}

/**
 * Storage manager (Phase 4, Day 36–37): show what the PWA keeps on this
 * phone and let the player free space WITHOUT losing anything. Clearing
 * only touches Cache Storage — scores, coins, progress and the offline
 * sync queue (localStorage) are never erased, so queued scores still sync.
 */
function StorageSection() {
  const { t } = useI18n()
  const [appBytes, setAppBytes] = useState<number | null>(null)
  const [fileBytes, setFileBytes] = useState<number | null>(null)
  const [queueN, setQueueN] = useState(0)
  const [online, setOnline] = useState(true)
  const [clearing, setClearing] = useState(false)

  /* Runs when the dialog opens (Radix mounts content on open). Deferred
   * one tick — keeps effects free of synchronous state writes. */
  const measure = useCallback(async () => {
    let local = 0
    let queue = 0
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)
        if (!k) continue
        local += k.length + (localStorage.getItem(k)?.length ?? 0)
        if (k === 'gz-score-queue') {
          try {
            const parsed: unknown = JSON.parse(localStorage.getItem(k) ?? '[]')
            if (Array.isArray(parsed)) queue = parsed.length
          } catch {
            /* unreadable queue — never block the UI on it */
          }
        }
      }
    } catch {
      /* storage blocked */
    }
    setAppBytes(local * 2) // UTF-16 approximation
    setQueueN(queue)
    setOnline(navigator.onLine)
    try {
      if (navigator.storage?.estimate) {
        const est = await navigator.storage.estimate()
        setFileBytes(est.usage ?? null)
      }
    } catch {
      /* estimate unsupported */
    }
  }, [])

  useEffect(() => {
    const id = window.setTimeout(() => {
      void measure()
    }, 0)
    return () => window.clearTimeout(id)
  }, [measure])

  const handleClear = async () => {
    setClearing(true)
    try {
      const keys = await caches.keys()
      await Promise.all(keys.map((k) => caches.delete(k)))
      toast.success(t.settings.storageCleared)
      void measure()
    } catch {
      /* cache API blocked — nothing to clear */
    } finally {
      setClearing(false)
    }
  }

  return (
    <div className="mt-2 rounded-xl border border-zinc-700/60 bg-zinc-800/40 p-3">
      <div className="flex items-center gap-2 text-sm font-bold text-amber-200">
        <Database className="h-4 w-4 shrink-0" aria-hidden="true" />
        {t.settings.storage}
      </div>
      <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">{t.settings.storageDesc}</p>

      <dl className="mt-2.5 flex flex-col gap-1.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <dt className="min-w-0 truncate text-zinc-300">{t.settings.storageAppData}</dt>
          <dd className="shrink-0 font-bold tabular-nums text-zinc-100" data-storage="app">
            {appBytes === null ? t.settings.storageUnknown : fmtBytes(appBytes)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="min-w-0 truncate text-zinc-300">{t.settings.storageFiles}</dt>
          <dd className="shrink-0 font-bold tabular-nums text-zinc-100" data-storage="files">
            {fileBytes === null ? t.settings.storageUnknown : fmtBytes(fileBytes)}
          </dd>
        </div>
      </dl>

      {queueN > 0 && (
        <p className="mt-2 rounded-lg bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300">
          {fmt(t.settings.storageQueue, { n: queueN })}
        </p>
      )}

      <Button
        variant="outline"
        onClick={() => void handleClear()}
        disabled={clearing || !online}
        className="mt-2.5 min-h-10 w-full border-zinc-600 bg-transparent text-xs font-bold text-zinc-200 hover:bg-zinc-800 hover:text-amber-200"
      >
        {t.settings.storageClear}
      </Button>
      <p className="mt-1.5 text-[11px] leading-snug text-zinc-500">
        {t.settings.storageClearDesc}
      </p>
    </div>
  )
}
