/** Best-effort light haptic feedback; silently ignored where unsupported. */
export function haptic(pattern: number | number[] = 8) {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return
  try {
    navigator.vibrate(pattern)
  } catch {
    // Some browsers throw when vibration is blocked by policy.
  }
}
