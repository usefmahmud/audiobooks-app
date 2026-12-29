import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  ArrowRight,
  BookmarkPlus,
  ListMusic,
  LoaderCircle,
  Pause,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  RotateCw,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react'
import { addBookmark } from '@/shared/lib/api'
import { useAuth } from '@/features/auth/auth-provider'
import { usePlayer } from '@/features/player/player-provider'
import { formatDuration } from '@/shared/lib/format'
import { CoverArt } from '@/features/catalog/cover-art'
import { QueuePanel } from '@/features/player/queue-panel'
import { Waveform } from '@/features/player/waveform'
import { SleepTimerControl } from '@/features/player/sleep-timer-control'

export function NowPlayingPage() {
  const { user } = useAuth()
  const {
    current,
    isPlaying,
    currentTime,
    duration,
    loading,
    error,
    speed,
    repeat,
    shuffle,
    queueOpen,
    queue,
    currentIndex,
    togglePlay,
    seek,
    skip,
    skipBackward,
    skipForward,
    next,
    previous,
    setSpeed,
    toggleShuffle,
    cycleRepeat,
    setQueueOpen,
  } = usePlayer()
  const [note, setNote] = useState('')
  const [bookmarkState, setBookmarkState] = useState('')

  if (!current) {
    return (
      <section className="np-empty">
        <p className="eyebrow">يُشغَّل الآن</p>
        <h1>مفيش حاجة شغالة</h1>
        <p>اختار كتاب من المكتبة وابدأ الاستماع.</p>
        <Link to="/" className="primary-btn">المكتبة</Link>
      </section>
    )
  }

  const total = duration || current.durationSec || 0
  const progress = total > 0 ? Math.min(1, currentTime / total) : 0
  const radius = 136
  const circumference = 2 * Math.PI * radius
  const activeChapterId = current.chapterId

  async function onBookmark() {
    if (!user) {
      setBookmarkState('سجّل دخولك الأول عشان تحفظ العلامة.')
      return
    }
    try {
      await addBookmark({ userId: user.id, chapterId: activeChapterId, positionSec: currentTime, note: note.trim() })
      setBookmarkState('اتحفظت العلامة.')
      setNote('')
    } catch (err) {
      setBookmarkState(err instanceof Error ? err.message : 'تعذر حفظ العلامة')
    }
  }

  return (
    <section className="now-playing-page">
      <div className="np-head">
        <Link to="/" className="back-link"><ArrowRight size={17} /> رجوع</Link>
        <span className="eyebrow">يُشغَّل الآن</span>
        <button type="button" className="icon-button" onClick={() => setQueueOpen(!queueOpen)} aria-label="القائمة" title="القائمة">
          <ListMusic size={19} />
        </button>
      </div>

      <div className="np-cover-stage">
        <svg className="np-ring" viewBox="0 0 300 300" aria-hidden="true">
          <circle cx="150" cy="150" r={radius} className="np-ring-track" />
          <circle
            cx="150"
            cy="150"
            r={radius}
            className="np-ring-progress"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - progress)}
          />
        </svg>
        <CoverArt title={current.bookTitle} coverPath={current.coverPath} className="np-cover" />
      </div>

      <div className="np-meta">
        <h1>{current.title}</h1>
        <p>{current.bookTitle}{current.author ? ` · ${current.author}` : ''}</p>
      </div>

      <Waveform progress={currentTime} duration={total} onSeek={seek} />
      <div className="np-times">
        <span>{formatDuration(currentTime)}</span>
        <span>{formatDuration(total)}</span>
      </div>

      {error && <p className="player-error" role="alert">{error}</p>}

      <div className="np-controls">
        <button type="button" className={`control-btn ${shuffle ? 'is-active' : ''}`} onClick={toggleShuffle} aria-label="عشوائي" aria-pressed={shuffle}><Shuffle size={18} /></button>
        <button type="button" className="control-btn" onClick={previous} aria-label="السابق"><SkipBack size={21} /></button>
        <button type="button" className="control-btn" onClick={() => skip(-skipBackward)} aria-label={`رجوع ${skipBackward} ثانية`}><RotateCcw size={18} /></button>
        <button type="button" className="np-play" onClick={togglePlay} aria-label={isPlaying ? 'إيقاف' : 'تشغيل'}>
          {loading ? <LoaderCircle className="spin" size={26} /> : isPlaying ? <Pause size={27} fill="currentColor" /> : <Play size={27} fill="currentColor" />}
        </button>
        <button type="button" className="control-btn" onClick={() => skip(skipForward)} aria-label={`تقدّم ${skipForward} ثانية`}><RotateCw size={18} /></button>
        <button type="button" className="control-btn" onClick={next} aria-label="التالي"><SkipForward size={21} /></button>
        <button type="button" className={`control-btn ${repeat !== 'off' ? 'is-active' : ''}`} onClick={cycleRepeat} aria-label="تكرار" aria-pressed={repeat !== 'off'}>{repeat === 'chapter' ? <Repeat1 size={18} /> : <Repeat size={18} />}</button>
      </div>

      <div className="np-options">
        <button type="button" className="chip-btn" onClick={() => setSpeed(speed >= 3 ? 0.5 : Number((speed + 0.25).toFixed(2)))} aria-label={`سرعة التشغيل ${speed} ضعف`}>{speed}x</button>
        <SleepTimerControl />
        <span className="np-next">التالي: {queue[currentIndex + 1]?.title || (repeat === 'queue' ? queue[0]?.title : 'نهاية القائمة')}</span>
      </div>

      <div className="np-bookmark">
        <label htmlFor="bookmark-note">احفظ اللحظة دي</label>
        <div className="np-bookmark-row">
          <input id="bookmark-note" value={note} onChange={(event) => setNote(event.target.value)} placeholder="ملاحظة اختيارية…" />
          <button type="button" className="secondary-btn" onClick={() => void onBookmark()}>
            <BookmarkPlus size={17} /> حفظ
          </button>
        </div>
        {bookmarkState && <p className="np-bookmark-state" role="status">{bookmarkState}</p>}
      </div>

      {queueOpen && <div className="np-queue"><QueuePanel onClose={() => setQueueOpen(false)} /></div>}
    </section>
  )
}
