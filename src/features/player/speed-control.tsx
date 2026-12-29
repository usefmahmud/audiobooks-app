import { useState } from 'react'
import { Gauge } from 'lucide-react'
import { usePlayer } from '@/features/player/player-provider'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { cn } from '@/utils/cn'

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 3]

export function SpeedControl({ className = '' }: { className?: string }) {
  const { speed, setSpeed } = usePlayer()
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="default"
        className={cn('gap-1.5 whitespace-nowrap', speed !== 1 && 'text-accent-text', className)}
        onClick={() => setOpen(true)}
        aria-label={`سرعة التشغيل ${speed} ضعف`}
      >
        <Gauge size={16} aria-hidden="true" />
        <span dir="ltr">{speed}x</span>
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>سرعة التشغيل</SheetTitle>
            <SheetDescription>اختار السرعة المناسبة ليك. هتتحفظ على حسابك تلقائيًا.</SheetDescription>
          </SheetHeader>
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="اختر سرعة التشغيل">
            {SPEEDS.map((value) => (
              <Button
                key={value}
                type="button"
                variant={speed === value ? 'default' : 'outline'}
                size="lg"
                className="text-sm"
                dir="ltr"
                onClick={() => {
                  setSpeed(value)
                  setOpen(false)
                }}
              >
                {value}x
              </Button>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
