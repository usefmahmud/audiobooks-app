import { useCallback, useEffect, useState } from 'react'
import { track } from '@/features/analytics'

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/** Captures Chrome/Android's deferred install prompt and exposes a single trigger. */
export function usePwaInstall() {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(false)

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
    if (standalone) {
      setInstalled(true)
      return
    }

    const onPrompt = (event: Event) => {
      event.preventDefault()
      setPromptEvent(event as InstallPromptEvent)
      track('pwa_install_available')
    }
    const onInstalled = () => {
      setPromptEvent(null)
      setInstalled(true)
      track('pwa_installed')
    }

    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const promptInstall = useCallback(async () => {
    if (!promptEvent) return
    track('pwa_install_clicked')
    await promptEvent.prompt()
    try {
      const choice = await promptEvent.userChoice
      track('pwa_install_choice', { outcome: choice.outcome })
    } catch {
      // The prompt can be dismissed or invalidated; either way it is consumed.
    }
    setPromptEvent(null)
  }, [promptEvent])

  return { canInstall: Boolean(promptEvent) && !installed, promptInstall }
}
