import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { createSignedAudioUrl, recordPlay, saveProgress, updatePlaybackSpeed } from '@/shared/lib/api'
import { useAuth } from '@/features/auth/auth-provider'

export type QueueItem = {
  chapterId: string
  bookId: string
  bookSlug: string
  bookTitle: string
  title: string
  author?: string
  coverPath?: string | null
  audioPath: string
  durationSec?: number | null
}

export type RepeatMode = 'off' | 'queue' | 'chapter'

type PlayerContextValue = {
  queue: QueueItem[]
  currentIndex: number
  current: QueueItem | null
  isPlaying: boolean
  currentTime: number
  duration: number
  volume: number
  muted: boolean
  speed: number
  repeat: RepeatMode
  shuffle: boolean
  queueOpen: boolean
  loading: boolean
  error: string
  playQueue: (items: QueueItem[], startIndex?: number, startAt?: number) => void
  togglePlay: () => void
  seek: (seconds: number) => void
  skip: (delta: number) => void
  next: () => void
  previous: () => void
  setSpeed: (speed: number) => void
  setVolume: (volume: number) => void
  toggleMute: () => void
  toggleShuffle: () => void
  cycleRepeat: () => void
  setQueueOpen: (open: boolean) => void
  addNext: (item: QueueItem) => void
  addLast: (item: QueueItem) => void
  removeAt: (index: number) => void
  moveItem: (from: number, to: number) => void
  jumpTo: (index: number) => void
}

const PlayerContext = createContext<PlayerContextValue | null>(null)

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const audioRef = useRef<HTMLAudioElement>(null)
  const [queue, setQueue] = useState<QueueItem[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolumeState] = useState(1)
  const [muted, setMuted] = useState(false)
  const [speed, setSpeedState] = useState(1)
  const [repeat, setRepeat] = useState<RepeatMode>('off')
  const [shuffle, setShuffle] = useState(false)
  const [queueOpen, setQueueOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [loadNonce, setLoadNonce] = useState(0)

  const originalQueue = useRef<QueueItem[]>([])
  const pendingPlay = useRef(false)
  const pendingStart = useRef(0)
  const currentRef = useRef<QueueItem | null>(null)
  const timeRef = useRef(0)
  const userRef = useRef(user)
  const speedRef = useRef(speed)

  const current = queue[currentIndex] ?? null
  currentRef.current = current
  userRef.current = user
  speedRef.current = speed
  timeRef.current = currentTime

  const persistProgress = useCallback((completed = false) => {
    const item = currentRef.current
    const activeUser = userRef.current
    if (!item || !activeUser) return
    void saveProgress({
      userId: activeUser.id,
      chapterId: item.chapterId,
      positionSec: timeRef.current,
      completed,
    }).catch((err) => console.error('progress save failed', err))
  }, [])

  const playQueue = useCallback((items: QueueItem[], startIndex = 0, startAt = 0) => {
    if (!items.length) return
    persistProgress()
    const index = clamp(startIndex, 0, items.length - 1)
    setQueue(items)
    setCurrentIndex(index)
    setCurrentTime(startAt)
    setDuration(items[index].durationSec ?? 0)
    pendingPlay.current = true
    pendingStart.current = startAt
    setShuffle(false)
    originalQueue.current = []
    setError('')
    setLoadNonce((n) => n + 1)
  }, [persistProgress])

  useEffect(() => {
    const audio = audioRef.current
    const item = queue[currentIndex]
    if (!audio || !item) return
    let cancelled = false
    setLoading(true)
    setError('')

    createSignedAudioUrl(item.audioPath)
      .then((url) => {
        if (cancelled) return
        const startAt = pendingStart.current
        pendingStart.current = 0
        audio.src = url
        audio.load()
        audio.playbackRate = speedRef.current
        const applyStart = () => {
          if (startAt > 0 && Number.isFinite(audio.duration)) {
            audio.currentTime = clamp(startAt, 0, Math.max(0, audio.duration - 1))
          }
          setLoading(false)
          if (pendingPlay.current) {
            pendingPlay.current = false
            void audio.play().catch((err) => {
              console.error('play failed', err)
              setError('تعذر تشغيل الصوت. جرّب تاني.')
              setIsPlaying(false)
            })
          }
        }
        if (audio.readyState >= 1) applyStart()
        else audio.addEventListener('loadedmetadata', applyStart, { once: true })
        if (userRef.current) {
          void recordPlay(userRef.current.id, item.chapterId).catch((err) => console.error('play event failed', err))
        }
      })
      .catch((err) => {
        if (cancelled) return
        console.error('signed url failed', err)
        setLoading(false)
        setError(err instanceof Error ? err.message : 'تعذر تحميل الصوت')
      })

    return () => {
      cancelled = true
    }
  }, [current?.chapterId, loadNonce])

  useEffect(() => {
    const audio = audioRef.current
    if (audio) audio.playbackRate = speed
  }, [speed])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.volume = volume
    audio.muted = muted
  }, [volume, muted])

  useEffect(() => {
    if (!user || !current || !isPlaying) return
    const timer = window.setInterval(() => persistProgress(), 10_000)
    const onHide = () => {
      if (document.visibilityState === 'hidden') persistProgress()
    }
    document.addEventListener('visibilitychange', onHide)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [user, current, isPlaying, persistProgress])

  const togglePlay = useCallback(() => {
    const audio = audioRef.current
    if (!audio || !currentRef.current) return
    if (audio.paused) {
      void audio.play().catch((err) => {
        console.error('play failed', err)
        setError('تعذر تشغيل الصوت. جرّب تاني.')
      })
    } else {
      audio.pause()
    }
  }, [])

  const seek = useCallback((seconds: number) => {
    const audio = audioRef.current
    if (!audio) return
    const max = Number.isFinite(audio.duration) ? audio.duration : duration
    audio.currentTime = clamp(seconds, 0, max)
    setCurrentTime(audio.currentTime)
    persistProgress()
  }, [duration, persistProgress])

  const skip = useCallback((delta: number) => {
    seek(timeRef.current + delta)
  }, [seek])

  const next = useCallback(() => {
    if (!queue.length) return
    persistProgress()
    let target = currentIndex
    if (shuffle && queue.length > 1) {
      do {
        target = Math.floor(Math.random() * queue.length)
      } while (target === currentIndex)
    } else if (currentIndex < queue.length - 1) {
      target = currentIndex + 1
    } else if (repeat === 'queue') {
      target = 0
    } else {
      setCurrentIndex(0)
      setCurrentTime(0)
      audioRef.current?.pause()
      return
    }
    pendingPlay.current = true
    pendingStart.current = 0
    setCurrentIndex(target)
    setLoadNonce((n) => n + 1)
  }, [queue, currentIndex, shuffle, repeat, persistProgress])

  const previous = useCallback(() => {
    if (!queue.length) return
    if (timeRef.current > 3) {
      seek(0)
      return
    }
    if (currentIndex > 0) {
      persistProgress()
      pendingPlay.current = true
      pendingStart.current = 0
      setCurrentIndex(currentIndex - 1)
      setLoadNonce((n) => n + 1)
    } else {
      seek(0)
    }
  }, [queue.length, currentIndex, seek, persistProgress])

  const handleEnded = useCallback(() => {
    persistProgress(true)
    if (repeat === 'chapter') {
      seek(0)
      void audioRef.current?.play()
      return
    }
    next()
  }, [repeat, next, seek, persistProgress])

  const setSpeed = useCallback((nextSpeed: number) => {
    setSpeedState(nextSpeed)
    if (userRef.current) {
      void updatePlaybackSpeed(userRef.current.id, nextSpeed).catch((err) => console.error('speed save failed', err))
    }
  }, [])

  const setVolume = useCallback((value: number) => {
    setVolumeState(clamp(value, 0, 1))
    if (value > 0) setMuted(false)
  }, [])

  const toggleMute = useCallback(() => setMuted((value) => !value), [])

  const toggleShuffle = useCallback(() => {
    if (!shuffle) {
      if (queue.length < 3) {
        setShuffle(true)
        return
      }
      originalQueue.current = queue
      const rest = queue
        .map((_, index) => index)
        .filter((index) => index !== currentIndex)
        .sort(() => Math.random() - 0.5)
      setQueue([queue[currentIndex], ...rest.map((index) => queue[index])])
      setCurrentIndex(0)
      setShuffle(true)
    } else {
      const restored = originalQueue.current
      if (restored.length === queue.length) {
        const activeId = currentRef.current?.chapterId
        const restoredIndex = restored.findIndex((item) => item.chapterId === activeId)
        setQueue(restored)
        setCurrentIndex(restoredIndex >= 0 ? restoredIndex : 0)
      }
      setShuffle(false)
    }
  }, [shuffle, queue, currentIndex])

  const cycleRepeat = useCallback(() => {
    setRepeat((mode) => (mode === 'off' ? 'queue' : mode === 'queue' ? 'chapter' : 'off'))
  }, [])

  const addNext = useCallback((item: QueueItem) => {
    setQueue((items) => {
      if (items.some((entry) => entry.chapterId === item.chapterId)) return items
      const index = items.findIndex((entry) => entry.chapterId === currentRef.current?.chapterId)
      const nextQueue = [...items]
      nextQueue.splice(index + 1, 0, item)
      return nextQueue
    })
  }, [])

  const addLast = useCallback((item: QueueItem) => {
    setQueue((items) => (items.some((entry) => entry.chapterId === item.chapterId) ? items : [...items, item]))
  }, [])

  const removeAt = useCallback((index: number) => {
    if (index < 0 || index >= queue.length) return
    const newQueue = queue.filter((_, i) => i !== index)
    if (!newQueue.length) {
      audioRef.current?.pause()
      setQueue([])
      setCurrentIndex(0)
      return
    }
    if (index < currentIndex) {
      setQueue(newQueue)
      setCurrentIndex(currentIndex - 1)
      return
    }
    if (index === currentIndex) {
      persistProgress()
      const nextIndex = Math.min(currentIndex, newQueue.length - 1)
      setQueue(newQueue)
      setCurrentIndex(nextIndex)
      pendingPlay.current = true
      pendingStart.current = 0
      setLoadNonce((n) => n + 1)
      return
    }
    setQueue(newQueue)
  }, [queue, currentIndex, persistProgress])

  const moveItem = useCallback((from: number, to: number) => {
    if (from === to || from < 0 || to < 0 || from >= queue.length || to >= queue.length) return
    const activeId = currentRef.current?.chapterId
    const newQueue = [...queue]
    const [moved] = newQueue.splice(from, 1)
    newQueue.splice(to, 0, moved)
    const newIndex = newQueue.findIndex((item) => item.chapterId === activeId)
    setQueue(newQueue)
    setCurrentIndex(newIndex >= 0 ? newIndex : 0)
  }, [queue])

  const jumpTo = useCallback((index: number) => {
    if (index < 0 || index >= queue.length) return
    persistProgress()
    pendingPlay.current = true
    pendingStart.current = 0
    setCurrentIndex(index)
    setLoadNonce((n) => n + 1)
    setQueueOpen(false)
  }, [queue.length, persistProgress])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio || !current || !('mediaSession' in navigator)) return
    navigator.mediaSession.metadata = new MediaMetadata({
      title: current.title,
      artist: current.author || current.bookTitle,
      album: current.bookTitle,
    })
    navigator.mediaSession.setActionHandler('play', () => void audio.play())
    navigator.mediaSession.setActionHandler('pause', () => audio.pause())
    navigator.mediaSession.setActionHandler('seekbackward', (details) => skip(-(details.seekOffset ?? 15)))
    navigator.mediaSession.setActionHandler('seekforward', (details) => skip(details.seekOffset ?? 30))
    navigator.mediaSession.setActionHandler('previoustrack', previous)
    navigator.mediaSession.setActionHandler('nexttrack', next)
    if (Number.isFinite(duration) && duration > 0) {
      navigator.mediaSession.setPositionState({ duration, position: Math.min(currentTime, duration), playbackRate: speed })
    }
    return () => {
      navigator.mediaSession.setActionHandler('play', null)
      navigator.mediaSession.setActionHandler('pause', null)
      navigator.mediaSession.setActionHandler('seekbackward', null)
      navigator.mediaSession.setActionHandler('seekforward', null)
      navigator.mediaSession.setActionHandler('previoustrack', null)
      navigator.mediaSession.setActionHandler('nexttrack', null)
    }
  }, [current, duration, currentTime, speed, skip, next, previous])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
      if (!currentRef.current) return
      if (event.code === 'Space') {
        event.preventDefault()
        togglePlay()
      } else if (event.code === 'ArrowLeft') {
        event.preventDefault()
        skip(-15)
      } else if (event.code === 'ArrowRight') {
        event.preventDefault()
        skip(15)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [togglePlay, skip])

  const value = useMemo<PlayerContextValue>(
    () => ({
      queue,
      currentIndex,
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
      playQueue,
      togglePlay,
      seek,
      skip,
      next,
      previous,
      setSpeed,
      setVolume,
      toggleMute,
      toggleShuffle,
      cycleRepeat,
      setQueueOpen,
      addNext,
      addLast,
      removeAt,
      moveItem,
      jumpTo,
    }),
    [
      queue,
      currentIndex,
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
      playQueue,
      togglePlay,
      seek,
      skip,
      next,
      previous,
      setSpeed,
      setVolume,
      toggleMute,
      toggleShuffle,
      cycleRepeat,
      addNext,
      addLast,
      removeAt,
      moveItem,
      jumpTo,
    ],
  )

  return (
    <PlayerContext.Provider value={value}>
      {children}
      <audio
        ref={audioRef}
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onDurationChange={(event) => {
          if (Number.isFinite(event.currentTarget.duration)) setDuration(event.currentTarget.duration)
        }}
        onPlay={() => setIsPlaying(true)}
        onPause={() => {
          setIsPlaying(false)
          persistProgress()
        }}
        onEnded={handleEnded}
        onError={() => {
          setLoading(false)
          setError('تعذر تشغيل الصوت. جرّب تاني.')
        }}
        hidden
      />
    </PlayerContext.Provider>
  )
}

export function usePlayer() {
  const value = useContext(PlayerContext)
  if (!value) throw new Error('usePlayer must be used inside PlayerProvider')
  return value
}
