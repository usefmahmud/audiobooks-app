import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'

type ToastAction = { label: string; onClick: () => void }
type Toast = { id: number; message: string; action?: ToastAction }
type ToastContextValue = { showToast: (message: string, action?: ToastAction) => void }

const ToastContext = createContext<ToastContextValue | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null)
  const timerRef = useRef<number | null>(null)

  const showToast = useCallback((message: string, action?: ToastAction) => {
    if (timerRef.current) window.clearTimeout(timerRef.current)
    setToast({ id: Date.now(), message, action })
    timerRef.current = window.setTimeout(() => setToast(null), action ? 5500 : 2600)
  }, [])

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 top-[calc(0.75rem+env(safe-area-inset-top))] z-[70] flex justify-center"
      >
        {toast && (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto inline-flex animate-[mini-in_220ms_cubic-bezier(0.2,0.8,0.2,1)_both] items-center rounded-full border border-border bg-popover/95 ps-4 pe-2 py-1 text-xs font-medium text-foreground shadow-2xl backdrop-blur-xl"
          >
            <span>{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                className="ms-3 min-h-11 rounded-[10px] px-2 font-semibold text-accent-text hover:bg-surface-raised"
                onClick={() => {
                  toast.action?.onClick()
                  setToast(null)
                }}
              >
                {toast.action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  return context ?? { showToast: () => {} }
}
