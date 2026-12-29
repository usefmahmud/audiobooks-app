import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from '@/components/ui/drawer'
import { QueuePanel } from '@/features/player/queue-panel'
import { useBackDismiss } from '@/features/player/use-back-dismiss'

type QueueDrawerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Mobile playlist drawer built on Vaul/shadcn Drawer. */
export function QueueDrawer({ open, onOpenChange }: QueueDrawerProps) {
  useBackDismiss(open, () => onOpenChange(false))
  return (
    <Drawer open={open} onOpenChange={onOpenChange} shouldScaleBackground={false}>
      <DrawerContent className="h-[86dvh] max-h-[86dvh] overflow-hidden p-0">
        <DrawerTitle className="sr-only">قائمة التشغيل</DrawerTitle>
        <DrawerDescription className="sr-only">الفصول الموجودة في قائمة التشغيل الحالية.</DrawerDescription>
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]">
          <QueuePanel onClose={() => onOpenChange(false)} />
        </div>
      </DrawerContent>
    </Drawer>
  )
}
