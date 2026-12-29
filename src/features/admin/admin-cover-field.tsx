import { useId, useState } from 'react'
import { ImagePlus, LoaderCircle, X } from 'lucide-react'
import { uploadCover } from '@/features/admin/admin-media'
import { errorMessage } from '@/features/admin/admin-utils'
import { CoverArt } from '@/features/catalog/cover-art'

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
    <div className="admin-cover-field">
      <div className="admin-cover-preview">
        <CoverArt title={title || 'غلاف'} coverPath={value} />
      </div>
      <div className="admin-cover-actions">
        <label
          htmlFor={inputId}
          className={`admin-btn admin-btn--secondary admin-btn--sm${locked ? ' is-disabled' : ''}`}
          aria-disabled={locked}
        >
          {busy ? (
            <LoaderCircle size={14} className="admin-spin" aria-hidden="true" />
          ) : (
            <ImagePlus size={14} aria-hidden="true" />
          )}
          {busy ? 'جارٍ رفع الغلاف…' : value ? 'تغيير الغلاف' : 'رفع غلاف'}
        </label>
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
          <button
            type="button"
            className="admin-btn admin-btn--ghost admin-btn--sm"
            onClick={() => {
              setError('')
              onChange(null)
            }}
            disabled={disabled}
          >
            <X size={14} aria-hidden="true" />
            إزالة
          </button>
        )}
      </div>
      {error && (
        <p className="admin-alert admin-alert--error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
