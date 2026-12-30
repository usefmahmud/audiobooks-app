import { lazy, Suspense } from 'react'

const PlayerPanel = lazy(() =>
  import('@/features/player/player-panel').then((module) => ({ default: module.PlayerPanel })),
)

export function LazyPlayerPanel() {
  return (
    <Suspense fallback={<div className="p-5 text-xs text-muted-foreground">جارٍ تجهيز المشغل…</div>}>
      <PlayerPanel />
    </Suspense>
  )
}
