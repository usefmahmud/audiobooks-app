import { useCallback, useEffect, useRef, useState } from 'react'
import { track } from '@/features/analytics'

/**
 * Registers the service worker and surfaces a waiting update so the UI can ask
 * before activating it. Without SKIP_WAITING the old shell stays active until reload.
 */
export function useServiceWorkerUpdate() {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null)
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null)
  const reloadingRef = useRef(false)

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return

    let disposed = false

    const trackRegistration = (registration: ServiceWorkerRegistration) => {
      if (disposed) return
      registrationRef.current = registration

      if (registration.waiting && navigator.serviceWorker.controller) {
        track('pwa_update_available')
        setWaitingWorker(registration.waiting)
      }

      registration.addEventListener('updatefound', () => {
        const installing = registration.installing
        if (!installing) return
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            track('pwa_update_available')
            setWaitingWorker(installing)
          }
        })
      })
    }

    const register = () => {
      navigator.serviceWorker
        .register('/sw.js')
        .then(trackRegistration)
        .catch((error) => console.error('service worker registration failed', error))
    }

    const onControllerChange = () => {
      if (reloadingRef.current) window.location.reload()
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && registrationRef.current) {
        void registrationRef.current.update().catch(() => {})
      }
    }

    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange)
    document.addEventListener('visibilitychange', onVisibility)
    if (document.readyState === 'complete') register()
    else window.addEventListener('load', register, { once: true })

    return () => {
      disposed = true
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('load', register)
    }
  }, [])

  const applyUpdate = useCallback(() => {
    if (!waitingWorker) return
    track('pwa_update_applied')
    reloadingRef.current = true
    waitingWorker.postMessage({ type: 'SKIP_WAITING' })
  }, [waitingWorker])

  return { updateAvailable: Boolean(waitingWorker), applyUpdate }
}
