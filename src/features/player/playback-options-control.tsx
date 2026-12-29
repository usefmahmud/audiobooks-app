import { useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { usePlayer } from '@/features/player/player-provider'
import { PlayerSheet } from '@/features/player/player-sheet'
import { Button } from '@/components/ui/button'
import { cn } from '@/utils/cn'

const BACK_OPTIONS = [10, 15, 30, 60]
const FORWARD_OPTIONS = [15, 30, 45, 90]

export function PlaybackOptionsControl({ className = '' }: { className?: string }) {
  const { skipBackward, skipForward, setSkipPreferences } = usePlayer()
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="default"
        className={cn('gap-1.5 whitespace-nowrap', className)}
        onClick={() => setOpen(true)}
        aria-label={`إعدادات التخطي ${skipBackward} للخلف و${skipForward} للأمام`}
      >
        <SlidersHorizontal size={16} aria-hidden="true" />
        <span>التخطي</span>
      </Button>

      <PlayerSheet
        open={open}
        onOpenChange={setOpen}
        title="إعدادات التخطي السريع"
        description="اختار مدة الرجوع والتقدّم اللي تناسبك. الإعداد ده بيتحفظ على جهازك."
      >
        <div className="flex flex-col gap-4">
          <div>
            <p className="mb-2 text-xs font-semibold text-foreground">الرجوع للخلف</p>
            <div className="grid grid-cols-4 gap-2" role="group" aria-label="مدة الرجوع للخلف">
              {BACK_OPTIONS.map((seconds) => (
                <Button
                  key={seconds}
                  type="button"
                  variant={skipBackward === seconds ? 'default' : 'outline'}
                  size="lg"
                  className="text-xs"
                  dir="ltr"
                  onClick={() => setSkipPreferences(seconds, skipForward)}
                >
                  {seconds}s
                </Button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-foreground">التقدّم للأمام</p>
            <div className="grid grid-cols-4 gap-2" role="group" aria-label="مدة التقدّم للأمام">
              {FORWARD_OPTIONS.map((seconds) => (
                <Button
                  key={seconds}
                  type="button"
                  variant={skipForward === seconds ? 'default' : 'outline'}
                  size="lg"
                  className="text-xs"
                  dir="ltr"
                  onClick={() => setSkipPreferences(skipBackward, seconds)}
                >
                  {seconds}s
                </Button>
              ))}
            </div>
          </div>

          <p className="m-0 rounded-[14px] border border-border bg-background/40 px-3 py-2.5 text-[11px] leading-relaxed text-muted-foreground">
            أزرار الرجوع والتقدّم في المشغل هتستخدم الإعدادات دي فورًا.
          </p>
        </div>
      </PlayerSheet>
    </>
  )
}
