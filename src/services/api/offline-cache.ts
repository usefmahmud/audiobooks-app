const CACHE_PREFIX = 'asdaa-cache:'

function readCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key)
    return raw === null ? null : (JSON.parse(raw) as T)
  } catch {
    return null
  }
}

function writeCache<T>(key: string, value: T) {
  try {
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(value))
  } catch {
    // Storage can be full or unavailable in private mode; live data still works.
  }
}

/**
 * Network-first read-through cache for public catalogue data. Stale data is
 * only used while the browser is offline, never to hide a live API error.
 */
export async function withOfflineCache<T>(key: string, loader: () => Promise<T>): Promise<T> {
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false
  if (offline) {
    const cached = readCache<T>(key)
    if (cached !== null) return cached
  }
  try {
    const value = await loader()
    writeCache(key, value)
    return value
  } catch (error) {
    const cached = readCache<T>(key)
    if (cached !== null && offline) return cached
    throw error
  }
}
