import { useId, useState } from 'react'
import { ImagePlus, LoaderCircle, X } from 'lucide-react'
import { uploadCover } from '@/features/admin/admin-media'
import { errorMessage } from '@/features/admin/admin-utils'
import { CoverArt } from '@/components'
import { Button } from '@/components/ui/button'
import { cn } from '@/utils/cn'

type CoverFieldProps = {
  title: string
  value: string | null
  onChange: (value: string | null) => void
  disabled?: boolean
}

export function CoverField({ title, value, onChange, disabled = false }: CoverFieldProps) {
  const inputId = useId()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const locked = busy || disabled

  async function handleFile(file: File | undefined) {
    if (!file) return
    setError('')
    setBusy(true)
    try {
      onChange(await uploadCover(file))
    } catch (err) {
      setError(errorMessage(err, 'تعذر رفع صورة الغلاف.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mb-3 flex flex-col gap-2.5">
      <div className="w-[min(170px,70%)]">
        <CoverArt title={title || 'غلاف'} coverPath={value} />
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          asChild
          variant="secondary"
          size="sm"
          aria-disabled={locked}
          className={cn(
            'h-11 cursor-pointer gap-1.5 px-3 text-xs',
            locked && 'pointer-events-none opacity-50',
          )}
        >
          <label htmlFor={inputId}>
            {busy ? (
              <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <ImagePlus size={14} aria-hidden="true" />
            )}
            {busy ? 'جارٍ رفع الغلاف…' : value ? 'تغيير الغلاف' : 'رفع غلاف'}
          </label>
        </Button>
        <input
          id={inputId}
          className="sr-only"
          type="file"
          accept="image/*"
          disabled={locked}
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            void handleFile(file)
          }}
        />
        {value && !busy && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-11 gap-1.5 px-3 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => {
              setError('')
              onChange(null)
            }}
            disabled={disabled}
          >
            <X size={14} aria-hidden="true" />
            إزالة
          </Button>
        )}
      </div>
      {error && (
        <p
          role="alert"
          className="rounded-[var(--radius-sm)] bg-red-500/15 px-2.5 py-2 text-xs leading-normal text-[light-dark(#9f1c14,#ffb4b4)]"
        >
          {error}
        </p>
      )}
    </div>
  )
}
