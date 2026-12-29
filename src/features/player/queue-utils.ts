import type { RepeatMode } from '@/features/player/player-provider'

/**
 * Next queue index for normal playback. Returns null when the queue is done
 * and repeat is off, so the caller can stop without jumping back to chapter 1.
 */
export function nextQueueIndex(
  currentIndex: number,
  length: number,
  repeat: RepeatMode,
  shuffle: boolean,
): number | null {
  if (length <= 0) return null
  if (shuffle && length > 1) {
    let target = currentIndex
    while (target === currentIndex) target = Math.floor(Math.random() * length)
    return target
  }
  if (currentIndex < length - 1) return currentIndex + 1
  if (repeat === 'queue') return 0
  return null
}
