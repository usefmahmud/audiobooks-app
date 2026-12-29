import { Link } from '@tanstack/react-router'
import {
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
  Volume2,
  VolumeX,
} from 'lucide-react'
import { usePlayer } from '@/features/player/player-provider'
import { formatDuration } from '@/shared/lib/format'
import { CoverArt } from '@/features/catalog/cover-art'
import { QueuePanel } from '@/features/player/queue-panel'
import { SleepTimerControl } from '@/features/player/sleep-timer-control'
import { Slider } from '@/shared/components/ui/slider'

export function PlayerPanel() {
  const {
    current,
    isPlaying,
    currentTime,
    duration,
    volume,
    muted,
    speed,
    repeat,
    shuffle,
    queueOpen,
    loading,
    error,
    togglePlay,
    seek,
    skip,
    skipBackward,
    skipForward,
    next,
    previous,
    setSpeed,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    setQueueOpen,
  } = usePlayer()

  if (!current) {
    return (
      <div className="player-empty">
        <span className="player-empty-icon" aria-hidden="true"><ListMusic size={24} /></span>
        <p>اختر كتابًا وابدأ الاستماع</p>
      </div>
    )
  }

  if (queueOpen) {
    return <QueuePanel onClose={() => setQueueOpen(false)} />
  }

  return (
    <div className="player-panel">
      <div className="player-panel-head">
        <span className="eyebrow">يُشغَّل الآن</span>
        <button type="button" className="icon-button" onClick={() => setQueueOpen(true)} aria-label="فتح القائمة" title="القائمة">
          <ListMusic size={19} />
        </button>
      </div>

      <Link to="/now-playing" className="player-cover-link" aria-label="فتح المشغل">
        <CoverArt title={current.bookTitle} coverPath={current.coverPath} className="player-cover" />
      </Link>

      <div className="player-meta">
        <Link to="/now-playing" className="player-title">{current.title}</Link>
        <p>{current.bookTitle}{current.author ? ` · ${current.author}` : ''}</p>
      </div>

      <div className="player-seek">
        <Slider
          value={[Math.min(currentTime, Math.max(duration, 1))]}
          max={Math.max(duration, 1)}
          step={0.5}
          dir="ltr"
          onValueChange={([value]) => seek(value)}
          aria-label="موضع التشغيل"
        />
        <div className="time-row">
          <span>{formatDuration(currentTime)}</span>
          <span>{formatDuration(duration || current.durationSec)}</span>
        </div>
      </div>

      {error && <p className="player-error" role="alert">{error}</p>}

      <div className="player-controls">
        <button type="button" className={`control-btn ${shuffle ? 'is-active' : ''}`} onClick={toggleShuffle} aria-label="عشوائي" aria-pressed={shuffle}>
          <Shuffle size={17} />
        </button>
        <button type="button" className="control-btn" onClick={previous} aria-label="السابق"><SkipBack size={19} /></button>
        <button type="button" className="control-btn" onClick={() => skip(-skipBackward)} aria-label={`رجوع ${skipBackward} ثانية`}><RotateCcw size={17} /></button>
        <button type="button" className="play-btn" onClick={togglePlay} aria-label={isPlaying ? 'إيقاف' : 'تشغيل'}>
          {loading ? <LoaderCircle className="spin" size={22} /> : isPlaying ? <Pause size={23} fill="currentColor" /> : <Play size={23} fill="currentColor" />}
        </button>
        <button type="button" className="control-btn" onClick={() => skip(skipForward)} aria-label={`تقدّم ${skipForward} ثانية`}><RotateCw size={17} /></button>
        <button type="button" className="control-btn" onClick={next} aria-label="التالي"><SkipForward size={19} /></button>
        <button type="button" className={`control-btn ${repeat !== 'off' ? 'is-active' : ''}`} onClick={cycleRepeat} aria-label="تكرار" aria-pressed={repeat !== 'off'}>
          {repeat === 'chapter' ? <Repeat1 size={17} /> : <Repeat size={17} />}
        </button>
      </div>

      <div className="player-options">
        <button type="button" className="chip-btn" onClick={() => setSpeed(speed >= 3 ? 0.5 : Number((speed + 0.25).toFixed(2)))} aria-label={`سرعة التشغيل ${speed} ضعف`}>
          {speed}x
        </button>
        <SleepTimerControl />
        <div className="volume-control">
          <button type="button" className="control-btn" onClick={toggleMute} aria-label={muted ? 'إلغاء الكتم' : 'كتم الصوت'}>
            {muted || volume === 0 ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
          <Slider
            value={[muted ? 0 : volume]}
            max={1}
            step={0.05}
            dir="ltr"
            onValueChange={([value]) => setVolume(value)}
            aria-label="مستوى الصوت"
          />
        </div>
      </div>
    </div>
  )
}
