import { useState } from 'react'
import { Moon } from 'lucide-react'
import { usePlayer } from '@/features/player/player-provider'
import { Button } from '@/libs/ui/components/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/libs/ui/components/sheet'
import { formatDuration } from '@/libs/domain/format'

const PRESETS = [5, 15, 30, 45, 60, 90]

export function SleepTimerControl({ className = '' }: { className?: string }) {
  const { sleepTimer, setSleepTimer, cancelSleepTimer } = usePlayer()
  const [open, setOpen] = useState(false)
  const [customMinutes, setCustomMinutes] = useState(20)

  const label =
    sleepTimer.mode === 'off'
      ? 'مؤقت النوم'
      : sleepTimer.mode === 'end'
        ? 'نهاية الفصل'
        : formatDuration(sleepTimer.remainingSec)

  function choose(mode: 'end' | 'minutes', minutes?: number) {
    setSleepTimer(mode, minutes)
    setOpen(false)
  }

  return (
    <>
      <Button
        type="button"
        variant={sleepTimer.mode === 'off' ? 'ghost' : 'secondary'}
        size="default"
        className={`sleep-trigger ${className}`}
        onClick={() => setOpen(true)}
        aria-label={sleepTimer.mode === 'off' ? 'مؤقت النوم' : `مؤقت النوم — ${label}`}
      >
        <Moon aria-hidden="true" />
        <span>{label}</span>
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>مؤقت النوم</SheetTitle>
            <SheetDescription>هنوقف الصوت لوحده، ونحفظ مكانك. يمكنك الإلغاء في أي وقت.</SheetDescription>
          </SheetHeader>

          {sleepTimer.mode !== 'off' && (
            <div className="sleep-active">
              <span>
                {sleepTimer.mode === 'end'
                  ? 'هيقف في نهاية الفصل الحالي'
                  : `فاضل ${formatDuration(sleepTimer.remainingSec)}`}
              </span>
              <Button type="button" variant="outline" size="sm" onClick={cancelSleepTimer}>
                إلغاء المؤقت
              </Button>
            </div>
          )}

          <div className="sleep-options" role="group" aria-label="مدة مؤقت النوم">
            <Button
              type="button"
              variant={sleepTimer.mode === 'end' ? 'default' : 'secondary'}
              size="lg"
              onClick={() => choose('end')}
            >
              نهاية الفصل
            </Button>
            {PRESETS.map((minutes) => (
              <Button
                key={minutes}
                type="button"
                variant={sleepTimer.mode === 'minutes' && sleepTimer.minutes === minutes ? 'default' : 'secondary'}
                size="lg"
                onClick={() => choose('minutes', minutes)}
              >
                {minutes} دقيقة
              </Button>
            ))}
          </div>

          <div className="sleep-custom">
            <label htmlFor="sleep-custom-minutes">وقت مخصص (5–120 دقيقة)</label>
            <div className="sleep-custom-row">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setCustomMinutes((value) => Math.max(5, value - 5))}
                aria-label="تقليل المدة 5 دقائق"
              >
                −
              </Button>
              <input
                id="sleep-custom-minutes"
                type="number"
                min={5}
                max={120}
                step={5}
                value={customMinutes}
                onChange={(event) => setCustomMinutes(Math.min(120, Math.max(5, Number(event.target.value) || 5)))}
                dir="ltr"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setCustomMinutes((value) => Math.min(120, value + 5))}
                aria-label="زيادة المدة 5 دقائق"
              >
                +
              </Button>
              <Button type="button" size="default" onClick={() => choose('minutes', customMinutes)}>
                ابدأ
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
