import { useEffect, useState } from 'react'
import { RefreshCw, Share2, WifiOff, X } from 'lucide-react'
import { useServiceWorkerUpdate } from '@/features/pwa/use-service-worker-update'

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
}

/** Global offline/update notices positioned clear of the mobile mini-player and nav. */
export function PwaStatus({ isMobile, hasMiniPlayer, isNowPlaying }: PwaStatusProps) {
  const online = useOnline()
  const { updateAvailable, applyUpdate } = useServiceWorkerUpdate()
  const [dismissed, setDismissed] = useState(false)
  const [iosHint, setIosHint] = useState(() => shouldShowIosHint())

  if (online && !updateAvailable && !iosHint) return null

  function dismissIosHint() {
    try {
      localStorage.setItem(IOS_HINT_KEY, '1')
    } catch {
      // Ignore storage failures.
    }
    setIosHint(false)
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
      {iosHint && (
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
