type AnalyticsValue = string | number | boolean | undefined | null

export type AnalyticsProperties = Record<string, AnalyticsValue>

type UmamiApi = {
  track?: (event?: string, data?: Record<string, unknown>) => void
}

declare global {
  interface Window {
    umami?: UmamiApi
  }
}

const trackerUrl = import.meta.env.VITE_UMAMI_SRC as string | undefined
const websiteId = import.meta.env.VITE_UMAMI_WEBSITE_ID as string | undefined

const enabled = Boolean(trackerUrl && websiteId)
let initialized = false
const pending: Array<{ name: string; properties?: Record<string, unknown> }> = []

function cleanProperties(properties?: AnalyticsProperties): Record<string, unknown> | undefined {
  if (!properties) return undefined
  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(properties)) {
    if (value === undefined || value === null) continue
    result[key] = typeof value === 'string' ? value.slice(0, 100) : value
  }
  return Object.keys(result).length ? result : undefined
}

function flush() {
  if (typeof window === 'undefined') return
  const api = window.umami
  if (!api?.track) return
  for (const item of pending.splice(0)) {
    api.track(item.name, item.properties)
  }
}

export function track(name: string, properties?: AnalyticsProperties) {
  if (!enabled) return
  const item = { name, properties: cleanProperties(properties) }
  if (window.umami?.track) {
    window.umami.track(item.name, item.properties)
    return
  }
  if (pending.length < 100) pending.push(item)
}

function addScript(src: string, attributes: Record<string, string>) {
  const script = document.createElement('script')
  script.defer = true
  script.src = src
  for (const [key, value] of Object.entries(attributes)) script.setAttribute(key, value)
  document.head.appendChild(script)
  return script
}

/** Loads the Umami tracker plus the replay/heatmap recorder once, in production only. */
export function initAnalytics() {
  if (!enabled || initialized || typeof document === 'undefined') return
  initialized = true

  const tracker = addScript(trackerUrl!, {
    'data-website-id': websiteId!,
    'data-asdaa-tracker': 'true',
  })
  tracker.addEventListener('load', () => {
    window.setTimeout(flush, 0)
  })

  // recorder.js powers session replays and heatmaps; it is configured per website in Umami.
  try {
    const recorderUrl = new URL('recorder.js', trackerUrl).href
    addScript(recorderUrl, {
      'data-website-id': websiteId!,
      'data-asdaa-recorder': 'true',
    })
  } catch {
    // A malformed VITE_UMAMI_SRC disables analytics rather than breaking the app.
  }

  window.setTimeout(flush, 1500)
}
