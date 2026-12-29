import { LoaderCircle, RotateCcw, SearchX } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function LoadingState({ label = 'جارٍ التحميل…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-[var(--radius-lg)] border border-border bg-card px-6 py-10 text-center text-[13px] text-muted-foreground" role="status">
      <LoaderCircle className="animate-spin" size={24} />
      <p className="m-0">{label}</p>
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-[var(--radius-lg)] border border-destructive/40 bg-card px-6 py-10 text-center text-[13px]" role="alert">
      <p className="m-0 text-muted-foreground">{message}</p>
      {onRetry && (
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          <RotateCcw size={16} />
          حاول تاني
        </Button>
      )}
    </div>
  )
}

export function EmptyState({ title, note }: { title: string; note?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-[var(--radius-lg)] border border-border bg-card px-6 py-10 text-center text-[13px]">
      <SearchX size={24} aria-hidden="true" />
      <strong className="text-foreground">{title}</strong>
      {note && <p className="m-0 text-muted-foreground">{note}</p>}
    </div>
  )
}
