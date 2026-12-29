import { LoaderCircle, RotateCcw, SearchX } from 'lucide-react'

export function LoadingState({ label = 'جارٍ التحميل…' }: { label?: string }) {
  return (
    <div className="state-box" role="status">
      <LoaderCircle className="spin" size={24} />
      <p>{label}</p>
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="state-box state-error" role="alert">
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="secondary-btn" onClick={onRetry}>
          <RotateCcw size={16} /> حاول تاني
        </button>
      )}
    </div>
  )
}

export function EmptyState({ title, note }: { title: string; note?: string }) {
  return (
    <div className="state-box">
      <SearchX size={24} aria-hidden="true" />
      <strong>{title}</strong>
      {note && <p>{note}</p>}
    </div>
  )
}
