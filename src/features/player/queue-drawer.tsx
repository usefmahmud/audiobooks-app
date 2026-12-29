import { useEffect, useState } from 'react'
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from '@/components/ui/drawer'
import { QueuePanel } from '@/features/player/queue-panel'
import { useBackDismiss } from '@/features/player/use-back-dismiss'

type QueueDrawerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const QUEUE_SNAPS = [0.55, 0.86]

/** Mobile playlist drawer built on Vaul/shadcn Drawer with half/full snap points. */
export function QueueDrawer({ open, onOpenChange }: QueueDrawerProps) {
  useBackDismiss(open, () => onOpenChange(false))
  const [snap, setSnap] = useState<number | string | null>(QUEUE_SNAPS[1])

  useEffect(() => {
    if (open) setSnap(QUEUE_SNAPS[1])
  }, [open])

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      shouldScaleBackground={false}
      snapPoints={QUEUE_SNAPS}
      activeSnapPoint={snap}
      setActiveSnapPoint={setSnap}
      fadeFromIndex={1}
    >
      <DrawerContent className="h-dvh max-h-dvh overflow-hidden p-0">
        <DrawerTitle className="sr-only">قائمة التشغيل</DrawerTitle>
        <DrawerDescription className="sr-only">الفصول الموجودة في قائمة التشغيل الحالية.</DrawerDescription>
        <div
          className="flex min-h-0 flex-1 flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]"
          style={{ height: snap === QUEUE_SNAPS[0] ? '55dvh' : '86dvh' }}
        >
          <QueuePanel onClose={() => onOpenChange(false)} />
        </div>
      </DrawerContent>
    </Drawer>
  )
}
