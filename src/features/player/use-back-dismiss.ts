import { useEffect, useId, useRef } from 'react'

/**
 * Lets Android/browser back close an open overlay before leaving the page.
 * Pushes a same-URL history marker while open and removes it again on normal UI close.
 */
export function useBackDismiss(open: boolean, onDismiss: () => void) {
  const id = useId()
  const dismissRef = useRef(onDismiss)
  dismissRef.current = onDismiss

  useEffect(() => {
    if (!open) return
    const marker = `overlay:${id}`
    const currentState = window.history.state as Record<string, unknown> | null
    if (currentState?.__overlayId !== marker) {
      window.history.pushState({ ...(currentState ?? {}), __overlayId: marker }, '', window.location.href)
    }

    let closedByPop = false
    const onPopState = () => {
      if ((window.history.state as Record<string, unknown> | null)?.__overlayId !== marker) {
        closedByPop = true
        dismissRef.current()
      }
    }

    window.addEventListener('popstate', onPopState)
    return () => {
      window.removeEventListener('popstate', onPopState)
      if (!closedByPop && (window.history.state as Record<string, unknown> | null)?.__overlayId === marker) {
        window.history.back()
      }
    }
  }, [open, id])
}
