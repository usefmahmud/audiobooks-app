import { AudioLines } from 'lucide-react'

export function Logo() {
  return (
    <div className="brand" aria-label="أصداء">
      <span className="brand-mark" aria-hidden="true">
        <AudioLines size={20} strokeWidth={2.4} />
      </span>
      <span className="brand-name">أصداء</span>
    </div>
  )
}
