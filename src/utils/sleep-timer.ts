export const SLEEP_FADE_SECONDS = 30

export function sleepFadeFactor(remainingSec: number): number {
  if (!Number.isFinite(remainingSec) || remainingSec >= SLEEP_FADE_SECONDS) return 1
  if (remainingSec <= 0) return 0
  return remainingSec / SLEEP_FADE_SECONDS
}

export function parseLastSleepMinutes(raw: string | null | undefined): number | null {
  const value = Number(raw)
  if (!Number.isInteger(value) || value < 5 || value > 120) return null
  return value
}
