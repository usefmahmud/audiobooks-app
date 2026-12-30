import { useEffect, useState } from 'react'
import { Bell, Download, RefreshCw, Share2, WifiOff, X } from 'lucide-react'
import { useServiceWorkerUpdate } from '@/features/pwa/use-service-worker-update'
import { useAuth } from '@/features/auth'
import { enablePush, getPushSubscription, isPushSupported, pushPermission } from '@/services/api/push'
import { track } from '@/features/analytics'

function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const onOnline = () => setOnline(true)
    const onOffline = () => setOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])
  return online
}

const IOS_HINT_KEY = 'audiobooks-ios-install-hint'
const INSTALL_PROMPT_KEY = 'audiobooks-install-prompt-dismissed'
const PUSH_PROMPT_KEY = 'audiobooks-push-prompt-dismissed'
const DISMISS_WINDOW_MS = 7 * 24 * 60 * 60 * 1000

function recentlyDismissed(key: string) {
  try {
    const value = localStorage.getItem(key)
    if (!value) return false
    const at = Number(value)
    return Number.isFinite(at) && Date.now() - at < DISMISS_WINDOW_MS
  } catch {
    return false
  }
}

function markDismissed(key: string) {
  try {
    localStorage.setItem(key, String(Date.now()))
  } catch {
    // Ignore storage failures.
  }
}

function shouldShowIosHint() {
  if (typeof navigator === 'undefined') return false
  try {
    if (localStorage.getItem(IOS_HINT_KEY)) return false
  } catch {
    return false
  }
  const ua = navigator.userAgent
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  const safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua)
  return ios && safari && !standalone
}

type PwaStatusProps = {
  isMobile: boolean
  hasMiniPlayer: boolean
  isNowPlaying: boolean
  canInstall: boolean
  promptInstall: () => Promise<void>
}

/** Global offline/update/install/notification notices positioned clear of the mobile mini-player and nav. */
export function PwaStatus({ isMobile, hasMiniPlayer, isNowPlaying, canInstall, promptInstall }: PwaStatusProps) {
  const online = useOnline()
  const { updateAvailable, applyUpdate } = useServiceWorkerUpdate()
  const { user } = useAuth()
  const [dismissed, setDismissed] = useState(false)
  const [iosHint, setIosHint] = useState(() => shouldShowIosHint())
  const [installDismissed, setInstallDismissed] = useState(() => recentlyDismissed(INSTALL_PROMPT_KEY))
  const [pushPromptDismissed, setPushPromptDismissed] = useState(() => recentlyDismissed(PUSH_PROMPT_KEY))
  const [pushEligible, setPushEligible] = useState(false)
  const [pushPromptReady, setPushPromptReady] = useState(false)
  const [pushBusy, setPushBusy] = useState(false)
  const [pushError, setPushError] = useState('')

  useEffect(() => {
    let cancelled = false
    if (!user || !isPushSupported() || pushPermission() !== 'default') {
      setPushEligible(false)
      return
    }
    void getPushSubscription()
      .then((subscription) => { if (!cancelled) setPushEligible(!subscription) })
      .catch(() => { if (!cancelled) setPushEligible(false) })
    return () => { cancelled = true }
  }, [user])

  const androidInstallVisible = canInstall && !installDismissed && !isNowPlaying
  const installShowing = androidInstallVisible || (iosHint && !isNowPlaying)

  useEffect(() => {
    if (!user || !pushEligible || pushPromptDismissed || installShowing) {
      setPushPromptReady(false)
      return
    }
    // Second prompt waits a little after the install prompt is gone.
    const timer = window.setTimeout(() => setPushPromptReady(true), 9000)
    return () => window.clearTimeout(timer)
  }, [user, pushEligible, pushPromptDismissed, installShowing])

  if (online && !updateAvailable && !iosHint && !androidInstallVisible && !pushPromptReady) return null

  function dismissIosHint() {
    try {
      localStorage.setItem(IOS_HINT_KEY, '1')
    } catch {
      // Ignore storage failures.
    }
    setIosHint(false)
  }

  function dismissInstallPrompt() {
    markDismissed(INSTALL_PROMPT_KEY)
    setInstallDismissed(true)
  }

  async function handleInstall() {
    try {
      await promptInstall()
    } finally {
      dismissInstallPrompt()
    }
  }

  function dismissPushPrompt() {
    markDismissed(PUSH_PROMPT_KEY)
    setPushPromptDismissed(true)
    setPushPromptReady(false)
  }

  async function handleEnablePush() {
    if (!user) return
    setPushBusy(true)
    setPushError('')
    try {
      await enablePush(user.id)
      track('push_enabled')
      markDismissed(PUSH_PROMPT_KEY)
      setPushPromptDismissed(true)
      setPushPromptReady(false)
      setPushEligible(false)
    } catch (err) {
      setPushError(err instanceof Error ? err.message : 'تعذر تفعيل الإشعارات.')
    } finally {
      setPushBusy(false)
    }
  }

  const bottom = !isMobile
    ? '1.5rem'
    : isNowPlaying
      ? 'calc(1rem + env(safe-area-inset-bottom))'
      : hasMiniPlayer
        ? 'calc(164px + env(safe-area-inset-bottom))'
        : 'calc(84px + env(safe-area-inset-bottom))'

  return (
    <div className="pointer-events-none fixed inset-x-4 z-[45] flex flex-col items-center gap-2" style={{ bottom }}>
      {!online && (
        <div
          role="status"
          className="pointer-events-auto flex items-center gap-2 rounded-full border border-border bg-popover/95 px-3.5 py-2 text-[11px] font-medium text-foreground shadow-xl backdrop-blur-xl"
        >
          <WifiOff size={14} aria-hidden="true" className="text-accent-text" />
          <span>مفيش نت — بتتصفح النسخة المحفوظة.</span>
        </div>
      )}
      {iosHint && !isNowPlaying && (
        <div
          role="status"
          className="pointer-events-auto flex w-full max-w-[430px] items-center gap-2 rounded-[18px] border border-border bg-popover/95 p-2.5 text-xs shadow-2xl backdrop-blur-xl"
        >
          <span className="grid size-10 flex-none place-items-center rounded-full bg-surface-raised text-accent-text" aria-hidden="true">
            <Share2 size={17} />
          </span>
          <p className="m-0 min-w-0 flex-1 leading-snug text-foreground">
            عشان تثبت أصداء على الآيفون: اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية».
          </p>
          <button
            type="button"
            onClick={dismissIosHint}
            aria-label="إغلاق تعليمات التثبيت"
            title="إغلاق"
            className="grid size-11 flex-none place-items-center rounded-full text-muted-foreground transition-colors hover:bg-surface-raised hover:text-foreground"
          >
            <X size={16} />
          </button>
        </div>
      )}
      {androidInstallVisible && (
        <div
          role="region"
          aria-label="تثبيت التطبيق"
          className="pointer-events-auto flex w-full max-w-[430px] items-center gap-2 rounded-[18px] border border-border bg-popover/95 p-2.5 text-xs shadow-2xl backdrop-blur-xl"
        >
          <span className="grid size-10 flex-none place-items-center rounded-full bg-primary/15 text-accent-text" aria-hidden="true">
            <Download size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="m-0 text-xs font-semibold text-foreground">ثبّت أصداء على جهازك</p>
            <p className="m-0 mt-0.5 text-[11px] leading-snug text-muted-foreground">استمع أوفلاين وافتحها بسرعة من غير المتصفح.</p>
          </div>
          <button
            type="button"
            onClick={() => void handleInstall()}
            className="h-11 flex-none rounded-full bg-primary px-4 text-xs font-bold text-primary-foreground transition-transform active:scale-95"
          >
            تثبيت
          </button>
          <button
            type="button"
            onClick={dismissInstallPrompt}
            aria-label="إغلاق عرض التثبيت"
            title="إغلاق"
            className="grid size-11 flex-none place-items-center rounded-full text-muted-foreground transition-colors hover:bg-surface-raised hover:text-foreground"
          >
            <X size={16} />
          </button>
        </div>
      )}
      {pushPromptReady && !installShowing && (
        <div
          role="region"
          aria-label="تفعيل الإشعارات"
          className="pointer-events-auto flex w-full max-w-[430px] items-center gap-2 rounded-[18px] border border-accent/30 bg-popover/95 p-2.5 text-xs shadow-2xl backdrop-blur-xl"
        >
          <span className="grid size-10 flex-none place-items-center rounded-full bg-accent/15 text-accent-text" aria-hidden="true">
            <Bell size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="m-0 text-xs font-semibold text-foreground">فعّل إشعارات أصداء</p>
            <p className="m-0 mt-0.5 text-[11px] leading-snug text-muted-foreground">
              {pushError || 'نبلغك بالإصدارات الجديدة ولو وقفت عن كتاب.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleEnablePush()}
            disabled={pushBusy}
            className="h-11 flex-none rounded-full bg-primary px-4 text-xs font-bold text-primary-foreground transition-transform active:scale-95 disabled:opacity-60"
          >
            {pushBusy ? '…' : 'تفعيل'}
          </button>
          <button
            type="button"
            onClick={dismissPushPrompt}
            aria-label="إغلاق عرض الإشعارات"
            title="إغلاق"
            className="grid size-11 flex-none place-items-center rounded-full text-muted-foreground transition-colors hover:bg-surface-raised hover:text-foreground"
          >
            <X size={16} />
          </button>
        </div>
      )}
      {updateAvailable && !dismissed && (
        <div
          role="status"
          className="pointer-events-auto flex w-full max-w-[430px] items-center gap-2 rounded-[18px] border border-accent/30 bg-popover/95 p-2.5 text-xs shadow-2xl backdrop-blur-xl"
        >
          <span className="grid size-10 flex-none place-items-center rounded-full bg-accent/15 text-accent-text" aria-hidden="true">
            <RefreshCw size={17} />
          </span>
          <p className="m-0 min-w-0 flex-1 leading-snug text-foreground">نزل تحديث جديد لأصداء.</p>
          <button
            type="button"
            onClick={applyUpdate}
            className="h-11 flex-none rounded-full bg-primary px-4 text-xs font-bold text-primary-foreground transition-transform active:scale-95"
          >
            تحديث
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="لاحقًا"
            title="لاحقًا"
            className="grid size-11 flex-none place-items-center rounded-full text-muted-foreground transition-colors hover:bg-surface-raised hover:text-foreground"
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  )
}
