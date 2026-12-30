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
import { coverUrl, createSignedAudioUrl, recordPlay, saveProgress, saveProgressKeepalive, updatePlaybackSpeed } from '@/services/api'
import { useAuth } from '@/features/auth'
import { nextQueueIndex } from '@/features/player/queue-utils'
import { getDownloadedAudioUrl } from '@/features/downloads'
import { track } from '@/features/analytics'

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
export type SleepMode = 'off' | 'end' | 'minutes'
export type SleepTimer = {
  mode: SleepMode
  minutes: number | null
  remainingSec: number
}

type SleepState = {
  mode: SleepMode
  minutes: number | null
  endsAt: number | null
}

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
  buffering: boolean
  error: string
  retry: () => void
  sleepTimer: SleepTimer
  skipBackward: number
  skipForward: number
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
  setSkipPreferences: (back: number, forward: number) => void
  setSleepTimer: (mode: 'end' | 'minutes', minutes?: number) => void
  cancelSleepTimer: () => void
  closePlayer: () => void
}

const PlayerContext = createContext<PlayerContextValue | null>(null)

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

import { sleepFadeFactor } from '@/utils/sleep-timer'

const SLEEP_KEY = 'audiobooks-sleep-timer'
const SLEEP_LAST_KEY = 'audiobooks-sleep-last-minutes'
const SKIP_KEY = 'audiobooks-skip'
const VOLUME_KEY = 'audiobooks-volume'
const SESSION_KEY = 'audiobooks-player-session'
const PENDING_KEY = 'audiobooks-pending-progress'

type PendingProgress = {
  userId: string
  chapterId: string
  positionSec: number
  completed?: boolean
}

function readPendingProgress(): PendingProgress[] {
  try {
    const raw = JSON.parse(localStorage.getItem(PENDING_KEY) || '[]') as PendingProgress[]
    return Array.isArray(raw) ? raw.filter((item) => item && typeof item.chapterId === 'string' && typeof item.userId === 'string') : []
  } catch {
    return []
  }
}

function writePendingProgress(items: PendingProgress[]) {
  try {
    if (items.length) localStorage.setItem(PENDING_KEY, JSON.stringify(items))
    else localStorage.removeItem(PENDING_KEY)
  } catch {
    // Storage can be unavailable in private mode.
  }
}

function queuePendingProgress(input: PendingProgress) {
  const items = readPendingProgress().filter((item) => !(item.userId === input.userId && item.chapterId === input.chapterId))
  items.push(input)
  writePendingProgress(items.slice(-20))
}

type StoredSession = {
  queue: QueueItem[]
  currentIndex: number
  currentTime: number
  repeat: RepeatMode
}

function readVolume() {
  try {
    const raw = JSON.parse(localStorage.getItem(VOLUME_KEY) || 'null') as { volume?: number; muted?: boolean } | null
    return { volume: clamp(Number(raw?.volume ?? 1), 0, 1), muted: Boolean(raw?.muted) }
  } catch {
    return { volume: 1, muted: false }
  }
}

function readSession(): StoredSession | null {
  try {
    const raw = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null') as StoredSession | null
    if (!raw || !Array.isArray(raw.queue) || !raw.queue.length) return null
    const queue = raw.queue.filter((item) => item && typeof item.chapterId === 'string' && typeof item.audioPath === 'string')
    if (!queue.length) return null
    const currentIndex = clamp(Number(raw.currentIndex) || 0, 0, queue.length - 1)
    const currentTime = Math.max(0, Number(raw.currentTime) || 0)
    const repeat = raw.repeat === 'queue' || raw.repeat === 'chapter' ? raw.repeat : 'off'
    return { queue, currentIndex, currentTime, repeat }
  } catch {
    return null
  }
}

function readSleepState(): SleepState {
  try {
    const raw = JSON.parse(localStorage.getItem(SLEEP_KEY) || 'null') as SleepState | null
    if (!raw || (raw.mode !== 'minutes' && raw.mode !== 'end')) return { mode: 'off', minutes: null, endsAt: null }
    if (raw.mode === 'minutes' && (!raw.endsAt || raw.endsAt <= Date.now())) {
      localStorage.removeItem(SLEEP_KEY)
      return { mode: 'off', minutes: null, endsAt: null }
    }
    return raw
  } catch {
    return { mode: 'off', minutes: null, endsAt: null }
  }
}

function readSkipPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(SKIP_KEY) || 'null') as { back?: number; forward?: number } | null
    return {
      back: clamp(Number(raw?.back) || 15, 5, 60),
      forward: clamp(Number(raw?.forward) || 30, 5, 90),
    }
  } catch {
    return { back: 15, forward: 30 }
  }
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth()
  const audioRef = useRef<HTMLAudioElement>(null)
  const [restored] = useState(readSession)
  const [queue, setQueue] = useState<QueueItem[]>(() => restored?.queue ?? [])
  const [currentIndex, setCurrentIndex] = useState(() => restored?.currentIndex ?? 0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(() => restored?.currentTime ?? 0)
  const [duration, setDuration] = useState(() => restored?.queue[restored.currentIndex]?.durationSec ?? 0)
  const [volume, setVolumeState] = useState(() => readVolume().volume)
  const [muted, setMuted] = useState(() => readVolume().muted)
  const [speed, setSpeedState] = useState(1)
  const [repeat, setRepeat] = useState<RepeatMode>(() => restored?.repeat ?? 'off')
  const [shuffle, setShuffle] = useState(false)
  const [queueOpen, setQueueOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [buffering, setBuffering] = useState(false)
  const [error, setError] = useState('')
  const [loadNonce, setLoadNonce] = useState(0)
  const [sleep, setSleep] = useState<SleepState>(readSleepState)
  const [sleepRemaining, setSleepRemaining] = useState(() => {
    const initial = readSleepState()
    return initial.mode === 'minutes' && initial.endsAt ? Math.max(0, Math.ceil((initial.endsAt - Date.now()) / 1000)) : 0
  })
  const [skipPrefs, setSkipPrefs] = useState(readSkipPrefs)

  const originalQueue = useRef<QueueItem[]>([])
  const pendingPlay = useRef(false)
  const pendingStart = useRef(restored?.currentTime ?? 0)
  const currentRef = useRef<QueueItem | null>(null)
  const timeRef = useRef(0)
  const userRef = useRef(user)
  const speedRef = useRef(speed)
  const volumeRef = useRef(volume)
  const sleepRef = useRef(sleep)
  const playingRef = useRef(false)
  const retryCountRef = useRef(0)
  const loadedChapterRef = useRef<string | null>(null)
  const urlCacheRef = useRef<Map<string, { url: string; expiresAt: number; objectUrl?: boolean }>>(new Map())
  const preloaderRef = useRef<HTMLAudioElement | null>(null)

  const current = queue[currentIndex] ?? null
  currentRef.current = current
  userRef.current = user
  speedRef.current = speed
  volumeRef.current = volume
  sleepRef.current = sleep
  playingRef.current = isPlaying
  timeRef.current = currentTime

  useEffect(() => {
    if (!profile?.playback_speed) return
    const saved = Number(profile.playback_speed)
    if (Number.isFinite(saved)) setSpeedState(clamp(saved, 0.5, 3))
  }, [profile?.playback_speed])

  const persistProgress = useCallback((completed = false, explicitPosition?: number) => {
    const item = currentRef.current
    const activeUser = userRef.current
    if (!item || !activeUser) return
    const input = {
      userId: activeUser.id,
      chapterId: item.chapterId,
      positionSec: explicitPosition ?? timeRef.current,
      completed,
    }
    if (navigator.onLine === false) {
      queuePendingProgress(input)
      return
    }
    void saveProgress(input).catch((err) => {
      console.error('progress save failed', err)
      queuePendingProgress(input)
    })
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
    retryCountRef.current = 0
    setError('')
    const first = items[index]
    track('play_queue_started', {
      book_id: first.bookId,
      book_title: first.bookTitle,
      chapter_id: first.chapterId,
      chapters: items.length,
      start_index: index,
      start_at: Math.round(startAt),
    })
    setLoadNonce((n) => n + 1)
  }, [persistProgress])

  const clearSleep = useCallback(() => {
    setSleep({ mode: 'off', minutes: null, endsAt: null })
    setSleepRemaining(0)
    localStorage.removeItem(SLEEP_KEY)
  }, [])

  const setSleepTimer = useCallback((mode: 'end' | 'minutes', minutes = 15) => {
    const safeMinutes = Math.min(120, Math.max(5, Math.round(minutes)))
    const next: SleepState =
      mode === 'end'
        ? { mode: 'end', minutes: null, endsAt: null }
        : { mode: 'minutes', minutes: safeMinutes, endsAt: Date.now() + safeMinutes * 60_000 }
    setSleep(next)
    localStorage.setItem(SLEEP_KEY, JSON.stringify(next))
    if (mode === 'minutes') localStorage.setItem(SLEEP_LAST_KEY, String(safeMinutes))
    setSleepRemaining(mode === 'minutes' ? safeMinutes * 60 : 0)
    track('sleep_timer_set', { mode, minutes: mode === 'minutes' ? safeMinutes : 0 })
  }, [])

  const cancelSleepTimer = useCallback(() => {
    track('sleep_timer_cancelled')
    clearSleep()
    if (audioRef.current) audioRef.current.volume = volumeRef.current
  }, [clearSleep])

  useEffect(() => {
    if (sleep.mode !== 'minutes' || !sleep.endsAt) return
    const audio = audioRef.current
    const tick = () => {
      const remaining = Math.max(0, (sleep.endsAt! - Date.now()) / 1000)
      setSleepRemaining(remaining)
      if (audio && !audio.paused && remaining > 0) {
        audio.volume = volumeRef.current * sleepFadeFactor(remaining)
      }
      if (remaining <= 0) {
        audio?.pause()
        persistProgress()
        track('sleep_timer_finished', { minutes: sleepRef.current.minutes ?? 0 })
        clearSleep()
        if (audio) audio.volume = volumeRef.current
      }
    }
    tick()
    const interval = window.setInterval(tick, 500)
    return () => {
      window.clearInterval(interval)
      if (audio) audio.volume = volumeRef.current
    }
  }, [sleep.mode, sleep.endsAt, persistProgress, clearSleep])

  const resolveAudioUrl = useCallback(async (item: QueueItem) => {
    const cached = urlCacheRef.current.get(item.chapterId)
    if (cached && cached.expiresAt > Date.now()) return cached.url
    const downloadedUrl = await getDownloadedAudioUrl(item.chapterId)
    if (downloadedUrl) {
      urlCacheRef.current.set(item.chapterId, {
        url: downloadedUrl,
        expiresAt: Date.now() + 60 * 60_000,
        objectUrl: true,
      })
      return downloadedUrl
    }
    const signedUrl = await createSignedAudioUrl(item.audioPath)
    urlCacheRef.current.set(item.chapterId, { url: signedUrl, expiresAt: Date.now() + 50 * 60_000 })
    return signedUrl
  }, [])

  useEffect(() => {
    return () => {
      const preloader = preloaderRef.current
      if (preloader) {
        preloader.pause()
        preloader.removeAttribute('src')
        preloaderRef.current = null
      }
      for (const entry of urlCacheRef.current.values()) {
        if (entry.objectUrl) URL.revokeObjectURL(entry.url)
      }
      urlCacheRef.current.clear()
    }
  }, [])

  useEffect(() => {
    const audio = audioRef.current
    const item = queue[currentIndex]
    if (!audio || !item) return
    if (loadedChapterRef.current !== item.chapterId) {
      loadedChapterRef.current = item.chapterId
      retryCountRef.current = 0
    }
    let cancelled = false
    setLoading(true)
    setBuffering(false)
    setError('')

    resolveAudioUrl(item)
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
        if (retryCountRef.current < 1) {
          retryCountRef.current += 1
          urlCacheRef.current.delete(item.chapterId)
          pendingPlay.current = true
          pendingStart.current = pendingStart.current || timeRef.current
          setLoadNonce((n) => n + 1)
          return
        }
        setLoading(false)
        setError(err instanceof Error ? err.message : 'تعذر تحميل الصوت')
      })

    return () => {
      cancelled = true
    }
  }, [current?.chapterId, loadNonce, resolveAudioUrl])

  // Warm the next chapter's metadata while the current one is playing. The
  // signed URL goes into the same cache used by the active loader so advancing
  // does not wait for another token round-trip.
  useEffect(() => {
    if (!isPlaying || loading || buffering) return
    let nextIndex = currentIndex + 1
    if (nextIndex >= queue.length) {
      if (repeat === 'queue' && queue.length > 1) nextIndex = 0
      else return
    }
    const nextItem = queue[nextIndex]
    if (!nextItem || nextItem.chapterId === current?.chapterId) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      if (cancelled) return
      void resolveAudioUrl(nextItem)
        .then((url) => {
          if (cancelled) return
          try {
            const preloader = new Audio()
            preloader.preload = 'metadata'
            preloader.src = url
            preloader.load()
            preloaderRef.current = preloader
            track('next_chapter_preloaded', {
              book_id: nextItem.bookId,
              chapter_id: nextItem.chapterId,
            })
          } catch {
            // Preloading is an optimisation; normal playback still works.
          }
        })
        .catch(() => {
          track('preload_failed', { book_id: nextItem.bookId, chapter_id: nextItem.chapterId })
        })
    }, 1800)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      const preloader = preloaderRef.current
      if (preloader) {
        preloader.pause()
        preloader.removeAttribute('src')
        preloaderRef.current = null
      }
    }
  }, [isPlaying, loading, buffering, currentIndex, queue, repeat, current?.chapterId, resolveAudioUrl])

  useEffect(() => {
    if (!loading) return
    const timer = window.setTimeout(() => {
      const audio = audioRef.current
      if (audio && audio.readyState < 1) {
        setLoading(false)
        setBuffering(false)
        setError('الصوت اتأخر في التحميل. جرّب تاني.')
      }
    }, 15_000)
    return () => window.clearTimeout(timer)
  }, [loading, current?.chapterId, loadNonce])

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
    try {
      localStorage.setItem(VOLUME_KEY, JSON.stringify({ volume, muted }))
    } catch {
      // Storage can be unavailable in private browsing; audio still works.
    }
  }, [volume, muted])

  useEffect(() => {
    const save = () => {
      if (!queue.length) {
        localStorage.removeItem(SESSION_KEY)
        return
      }
      try {
        localStorage.setItem(SESSION_KEY, JSON.stringify({ queue, currentIndex, currentTime: timeRef.current, repeat }))
      } catch {
        // Storage quota/privacy mode: skip persistence without breaking playback.
      }
    }
    save()
    const timer = window.setInterval(save, 5000)
    window.addEventListener('pagehide', save)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('pagehide', save)
    }
  }, [queue, currentIndex, repeat])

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

  useEffect(() => {
    const flush = () => {
      const item = currentRef.current
      const activeUser = userRef.current
      if (!item || !activeUser) return
      const input = { userId: activeUser.id, chapterId: item.chapterId, positionSec: timeRef.current }
      if (navigator.onLine === false) {
        queuePendingProgress(input)
        return
      }
      // keepalive fetch survives the pagehide/beforeunload teardown.
      saveProgressKeepalive(input)
    }
    window.addEventListener('pagehide', flush)
    window.addEventListener('beforeunload', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      window.removeEventListener('beforeunload', flush)
    }
  }, [])

  useEffect(() => {
    if (!user || navigator.onLine === false) return
    let cancelled = false
    const flushPending = async () => {
      const items = readPendingProgress()
      if (!items.length) return
      const remaining: PendingProgress[] = []
      for (const item of items) {
        if (item.userId !== user.id) {
          remaining.push(item)
          continue
        }
        try {
          await saveProgress(item)
        } catch {
          remaining.push(item)
        }
      }
      if (!cancelled) writePendingProgress(remaining)
    }
    void flushPending()
    window.addEventListener('online', flushPending)
    return () => {
      cancelled = true
      window.removeEventListener('online', flushPending)
    }
  }, [user])

  const togglePlay = useCallback(() => {
    const audio = audioRef.current
    if (!audio || !currentRef.current) return
    if (audio.paused) {
      setError('')
      void audio.play().catch((err) => {
        console.error('play failed', err)
        setError('تعذر تشغيل الصوت. جرّب تاني.')
      })
    } else {
      const item = currentRef.current
      track('playback_paused', {
        book_id: item.bookId,
        chapter_id: item.chapterId,
        position_sec: Math.round(timeRef.current),
      })
      audio.pause()
    }
  }, [])

  const seek = useCallback((seconds: number) => {
    const audio = audioRef.current
    if (!audio) return
    const max = Number.isFinite(audio.duration) ? audio.duration : duration
    audio.currentTime = clamp(seconds, 0, max)
    timeRef.current = audio.currentTime
    setCurrentTime(audio.currentTime)
    persistProgress(false, audio.currentTime)
  }, [duration, persistProgress])

  const skip = useCallback((delta: number) => {
    track('skip_used', { direction: delta < 0 ? 'back' : 'forward', seconds: Math.abs(delta) })
    seek(timeRef.current + delta)
  }, [seek])

  const advance = useCallback((completed: boolean) => {
    if (!queue.length) return
    if (!completed) persistProgress()
    const target = nextQueueIndex(currentIndex, queue.length, repeat, shuffle)
    if (target === null) {
      audioRef.current?.pause()
      setIsPlaying(false)
      return
    }
    pendingPlay.current = true
    pendingStart.current = 0
    const nextItem = queue[target]
    if (nextItem) {
      track('chapter_changed', {
        direction: completed ? 'auto' : 'next',
        from_chapter_id: currentRef.current?.chapterId ?? '',
        to_chapter_id: nextItem.chapterId,
        book_id: nextItem.bookId,
        chapter_title: nextItem.title,
      })
    }
    setCurrentIndex(target)
    setLoadNonce((n) => n + 1)
  }, [queue, currentIndex, shuffle, repeat, persistProgress])

  const next = useCallback(() => advance(false), [advance])

  const previous = useCallback(() => {
    if (!queue.length) return
    if (timeRef.current > 3) {
      track('chapter_restarted', { reason: 'position', chapter_id: currentRef.current?.chapterId ?? '' })
      seek(0)
      return
    }
    if (currentIndex > 0) {
      persistProgress()
      pendingPlay.current = true
      pendingStart.current = 0
      const prevItem = queue[currentIndex - 1]
      if (prevItem) {
        track('chapter_changed', {
          direction: 'previous',
          from_chapter_id: currentRef.current?.chapterId ?? '',
          to_chapter_id: prevItem.chapterId,
          book_id: prevItem.bookId,
          chapter_title: prevItem.title,
        })
      }
      setCurrentIndex(currentIndex - 1)
      setLoadNonce((n) => n + 1)
    } else {
      track('chapter_restarted', { reason: 'start', chapter_id: currentRef.current?.chapterId ?? '' })
      seek(0)
    }
  }, [queue.length, currentIndex, seek, persistProgress])

  const handleEnded = useCallback(() => {
    const finished = queue[currentIndex]
    if (finished) {
      track('chapter_completed', {
        book_id: finished.bookId,
        book_title: finished.bookTitle,
        chapter_id: finished.chapterId,
        chapter_title: finished.title,
        duration_sec: Math.round(duration || finished.durationSec || 0),
      })
    }
    persistProgress(true)
    if (sleepRef.current.mode === 'end') {
      track('sleep_timer_finished', { mode: 'end', minutes: 0 })
      audioRef.current?.pause()
      clearSleep()
      return
    }
    if (repeat === 'chapter') {
      seek(0)
      void audioRef.current?.play()
      return
    }
    advance(true)
  }, [repeat, advance, seek, persistProgress, clearSleep])

  const setSpeed = useCallback((nextSpeed: number) => {
    const clamped = clamp(nextSpeed, 0.5, 3)
    track('playback_speed_changed', { speed: clamped })
    setSpeedState(clamped)
    if (userRef.current) {
      void updatePlaybackSpeed(userRef.current.id, clamped).catch((err) => console.error('speed save failed', err))
    }
  }, [])

  const setVolume = useCallback((value: number) => {
    setVolumeState(clamp(value, 0, 1))
    if (value > 0) setMuted(false)
  }, [])

  const toggleMute = useCallback(() => setMuted((value) => !value), [])

  const toggleShuffle = useCallback(() => {
    track('shuffle_toggled', { enabled: !shuffle })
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
    const nextMode = repeat === 'off' ? 'queue' : repeat === 'queue' ? 'chapter' : 'off'
    track('repeat_changed', { mode: nextMode })
    setRepeat(nextMode)
  }, [repeat])

  const setSkipPreferences = useCallback((back: number, forward: number) => {
    const next = {
      back: clamp(Math.round(back), 5, 60),
      forward: clamp(Math.round(forward), 5, 90),
    }
    setSkipPrefs(next)
    track('skip_preferences_changed', { back_sec: next.back, forward_sec: next.forward })
    try {
      localStorage.setItem(SKIP_KEY, JSON.stringify(next))
    } catch {
      // Private browsing: the new interval still applies for this session.
    }
  }, [])

  const addNext = useCallback((item: QueueItem) => {
    track('queue_item_added', { position: 'next', book_id: item.bookId, chapter_id: item.chapterId })
    setQueue((items) => {
      if (items.some((entry) => entry.chapterId === item.chapterId)) return items
      const index = items.findIndex((entry) => entry.chapterId === currentRef.current?.chapterId)
      const nextQueue = [...items]
      nextQueue.splice(index + 1, 0, item)
      return nextQueue
    })
  }, [])

  const addLast = useCallback((item: QueueItem) => {
    track('queue_item_added', { position: 'last', book_id: item.bookId, chapter_id: item.chapterId })
    setQueue((items) => (items.some((entry) => entry.chapterId === item.chapterId) ? items : [...items, item]))
  }, [])

  const removeAt = useCallback((index: number) => {
    if (index < 0 || index >= queue.length) return
    track('queue_item_removed', { index, chapter_id: queue[index]?.chapterId ?? '' })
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
    track('queue_reordered', { from, to })
    const activeId = currentRef.current?.chapterId
    const newQueue = [...queue]
    const [moved] = newQueue.splice(from, 1)
    newQueue.splice(to, 0, moved)
    const newIndex = newQueue.findIndex((item) => item.chapterId === activeId)
    setQueue(newQueue)
    setCurrentIndex(newIndex >= 0 ? newIndex : 0)
  }, [queue])

  const closePlayer = useCallback(() => {
    const item = currentRef.current
    persistProgress()
    audioRef.current?.pause()
    pendingPlay.current = false
    clearSleep()
    setQueue([])
    setCurrentIndex(0)
    setCurrentTime(0)
    setDuration(0)
    setQueueOpen(false)
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = null
      navigator.mediaSession.playbackState = 'none'
    }
    track('player_closed', { book_id: item?.bookId ?? '', chapter_id: item?.chapterId ?? '' })
  }, [persistProgress, clearSleep])

  const jumpTo = useCallback((index: number) => {
    if (index < 0 || index >= queue.length) return
    track('chapter_changed', {
      direction: 'queue',
      from_chapter_id: currentRef.current?.chapterId ?? '',
      to_chapter_id: queue[index]?.chapterId ?? '',
      book_id: queue[index]?.bookId ?? '',
      chapter_title: queue[index]?.title ?? '',
    })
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
    const artworkUrl = coverUrl(current.coverPath)
    navigator.mediaSession.metadata = new MediaMetadata({
      title: current.title,
      artist: current.author || current.bookTitle,
      album: current.bookTitle,
      artwork: artworkUrl ? [{ src: artworkUrl, sizes: '512x512', type: 'image/svg+xml' }] : [],
    })
    navigator.mediaSession.setActionHandler('play', () => void audio.play())
    navigator.mediaSession.setActionHandler('pause', () => audio.pause())
    navigator.mediaSession.setActionHandler('stop', () => audio.pause())
    navigator.mediaSession.setActionHandler('seekbackward', (details) => skip(-(details.seekOffset ?? skipPrefs.back)))
    navigator.mediaSession.setActionHandler('seekforward', (details) => skip(details.seekOffset ?? skipPrefs.forward))
    navigator.mediaSession.setActionHandler('seekto', (details) => {
      if (typeof details.seekTime === 'number') seek(details.seekTime)
    })
    navigator.mediaSession.setActionHandler('previoustrack', previous)
    navigator.mediaSession.setActionHandler('nexttrack', next)
    return () => {
      navigator.mediaSession.setActionHandler('play', null)
      navigator.mediaSession.setActionHandler('pause', null)
      navigator.mediaSession.setActionHandler('stop', null)
      navigator.mediaSession.setActionHandler('seekbackward', null)
      navigator.mediaSession.setActionHandler('seekforward', null)
      navigator.mediaSession.setActionHandler('seekto', null)
      navigator.mediaSession.setActionHandler('previoustrack', null)
      navigator.mediaSession.setActionHandler('nexttrack', null)
    }
  }, [current, skipPrefs, skip, next, previous, seek])

  useEffect(() => {
    if (!('mediaSession' in navigator)) return
    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused'
    if (Number.isFinite(duration) && duration > 0) {
      try {
        navigator.mediaSession.setPositionState({ duration, position: Math.min(currentTime, duration), playbackRate: speed })
      } catch {
        // Some browsers reject position updates during teardown; safe to ignore.
      }
    }
  }, [currentTime, duration, speed, isPlaying])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
      if (!currentRef.current) return
      if (event.code === 'Space') {
        if (target?.closest('button, a, [role="button"]')) return
        event.preventDefault()
        togglePlay()
      } else if (event.code === 'ArrowLeft') {
        event.preventDefault()
        skip(-skipPrefs.back)
      } else if (event.code === 'ArrowRight') {
        event.preventDefault()
        skip(skipPrefs.forward)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [togglePlay, skip, skipPrefs])

  const retryAudio = useCallback(() => {
    if (!currentRef.current) return
    if (retryCountRef.current >= 1) {
      setLoading(false)
      setBuffering(false)
      setError('تعذر تشغيل الصوت. جرّب تاني.')
      return
    }
    retryCountRef.current += 1
    const audio = audioRef.current
    pendingPlay.current = Boolean(playingRef.current || pendingPlay.current || (audio && !audio.paused))
    pendingStart.current = timeRef.current
    setLoading(true)
    setBuffering(false)
    setError('')
    setLoadNonce((n) => n + 1)
  }, [])

  const retry = useCallback(() => {
    retryCountRef.current = 0
    retryAudio()
  }, [retryAudio])

  const sleepTimer = useMemo<SleepTimer>(
    () => ({ mode: sleep.mode, minutes: sleep.minutes, remainingSec: sleepRemaining }),
    [sleep.mode, sleep.minutes, sleepRemaining],
  )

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
      buffering,
      error,
      retry,
      sleepTimer,
      skipBackward: skipPrefs.back,
      skipForward: skipPrefs.forward,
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
      setSkipPreferences,
      setSleepTimer,
      cancelSleepTimer,
      closePlayer,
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
      buffering,
      error,
      retry,
      sleepTimer,
      skipPrefs,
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
      setSkipPreferences,
      setSleepTimer,
      cancelSleepTimer,
      closePlayer,
    ],
  )

  return (
    <PlayerContext.Provider value={value}>
      {children}
      <audio
        ref={audioRef}
        onTimeUpdate={(event) => {
          timeRef.current = event.currentTarget.currentTime
          setCurrentTime(event.currentTarget.currentTime)
        }}
        onDurationChange={(event) => {
          if (Number.isFinite(event.currentTarget.duration)) setDuration(event.currentTarget.duration)
        }}
        preload="metadata"
        playsInline
        onPlay={() => {
          const item = currentRef.current
          if (item) {
            track('play_started', {
              book_id: item.bookId,
              book_title: item.bookTitle,
              chapter_id: item.chapterId,
              chapter_title: item.title,
              speed,
            })
          }
          setIsPlaying(true)
          setBuffering(false)
        }}
        onPlaying={() => {
          setLoading(false)
          setBuffering(false)
        }}
        onCanPlay={() => setBuffering(false)}
        onWaiting={() => setBuffering(true)}
        onStalled={() => setBuffering(true)}
        onPause={(event) => {
          timeRef.current = event.currentTarget.currentTime
          setIsPlaying(false)
          setBuffering(false)
          persistProgress(false, event.currentTarget.currentTime)
        }}
        onEnded={handleEnded}
        onError={() => {
          setBuffering(false)
          retryAudio()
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
