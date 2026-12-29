import type { ReactNode } from 'react'
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from '@/components/ui/drawer'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useIsMobile } from '@/features/player/use-is-mobile'
import { useBackDismiss } from '@/features/player/use-back-dismiss'

type PlayerSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: ReactNode
}

/**
 * Player controls render as a Vaul bottom drawer on mobile (drag-to-dismiss,
 * real close animation) and keep the Radix sheet on desktop.
 */
export function PlayerSheet({ open, onOpenChange, title, description, children }: PlayerSheetProps) {
  const isMobile = useIsMobile()
  useBackDismiss(open, () => onOpenChange(false))

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} shouldScaleBackground={false}>
        <DrawerContent className="max-h-[88dvh] overflow-y-auto px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="mb-4 pe-2 text-start">
            <DrawerTitle>{title}</DrawerTitle>
            {description && <DrawerDescription className="mt-1">{description}</DrawerDescription>}
          </div>
          {children}
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          {description && <SheetDescription>{description}</SheetDescription>}
        </SheetHeader>
        {children}
      </SheetContent>
    </Sheet>
  )
}
