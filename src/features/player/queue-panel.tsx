import { GripVertical, Play, X } from 'lucide-react'
import { usePlayer } from '@/features/player/player-provider'
import { formatDuration } from '@/libs/domain/format'

export function QueuePanel({ onClose }: { onClose?: () => void }) {
  const { queue, currentIndex, jumpTo, removeAt, moveItem } = usePlayer()

  if (!queue.length) {
    return (
      <div className="queue-panel">
        <div className="queue-head">
          <strong>القائمة</strong>
          {onClose && <button type="button" className="icon-button" onClick={onClose} aria-label="إغلاق القائمة"><X size={17} /></button>}
        </div>
        <p className="queue-empty">مفيش حلقات في القائمة.</p>
      </div>
    )
  }

  return (
    <div className="queue-panel">
      <div className="queue-head">
        <strong>القائمة <span>{queue.length}</span></strong>
        {onClose && <button type="button" className="icon-button" onClick={onClose} aria-label="إغلاق القائمة"><X size={17} /></button>}
      </div>
      <ol className="queue-list">
        {queue.map((item, index) => (
          <li
            key={`${item.chapterId}-${index}`}
            className={`queue-item ${index === currentIndex ? 'is-current' : ''}`}
            draggable
            onDragStart={(event) => event.dataTransfer.setData('text/plain', String(index))}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault()
              const from = Number(event.dataTransfer.getData('text/plain'))
              if (Number.isInteger(from)) moveItem(from, index)
            }}
          >
            <span className="queue-grip" aria-hidden="true"><GripVertical size={16} /></span>
            <button type="button" className="queue-jump" onClick={() => jumpTo(index)} aria-label={`تشغيل ${item.title}`}>
              <span className="queue-title">{item.title}</span>
              <span className="queue-sub">{item.bookTitle}{item.durationSec ? ` · ${formatDuration(item.durationSec)}` : ''}</span>
            </button>
            <div className="queue-actions">
              <button type="button" className="queue-icon-btn" onClick={() => jumpTo(index)} aria-label={`تشغيل ${item.title}`}><Play size={14} /></button>
              <button type="button" className="queue-icon-btn" onClick={() => removeAt(index)} aria-label={`إزالة ${item.title}`}><X size={15} /></button>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
