import { Link } from '@tanstack/react-router'
import { Pause, Play, SkipForward } from 'lucide-react'
import { usePlayer } from '@/features/player/player-provider'
import { CoverArt } from '@/shared-features/catalog-ui'

export function MiniPlayer() {
  const { current, isPlaying, currentTime, duration, togglePlay, next } = usePlayer()
  if (!current) return null
  const progress = Math.min(100, (currentTime / Math.max(duration || current.durationSec || 1, 1)) * 100)
  return (
    <div className="mini-player" role="region" aria-label="المشغل المصغر">
      <div className="mini-progress" aria-hidden="true"><span style={{ width: `${progress}%` }} /></div>
      <Link to="/now-playing" className="mini-info" aria-label="فتح المشغل">
        <CoverArt title={current.bookTitle} coverPath={current.coverPath} className="mini-cover" />
        <span className="mini-text">
          <strong>{current.title}</strong>
          <span>{current.bookTitle}</span>
        </span>
      </Link>
      <div className="mini-controls">
        <button type="button" onClick={togglePlay} aria-label={isPlaying ? 'إيقاف' : 'تشغيل'}>
          {isPlaying ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}
        </button>
        <button type="button" onClick={next} aria-label="التالي"><SkipForward size={18} /></button>
      </div>
    </div>
  )
}
