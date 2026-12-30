import { useState } from 'react'
import { Moon } from 'lucide-react'
import { usePlayer } from '@/features/player/player-provider'
import { Button } from '@/components/ui/button'
import { PlayerSheet } from '@/features/player/player-sheet'
import { Input } from '@/components/ui/input'
import { formatDuration } from '@/utils/format'
import { cn } from '@/utils/cn'

const PRESETS = [5, 15, 30, 45, 60, 90]

export function SleepTimerControl({ className = '' }: { className?: string }) {
  const { sleepTimer, setSleepTimer, cancelSleepTimer } = usePlayer()
  const [open, setOpen] = useState(false)
  const [customMinutes, setCustomMinutes] = useState(() => {
    try {
      const saved = Number(localStorage.getItem('audiobooks-sleep-last-minutes'))
      return Number.isFinite(saved) && saved >= 5 && saved <= 120 ? Math.round(saved) : 20
    } catch {
      return 20
    }
  })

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
        variant="ghost"
        size="default"
        className={cn('gap-1.5 whitespace-nowrap', sleepTimer.mode !== 'off' && 'text-accent-text', className)}
        onClick={() => setOpen(true)}
        aria-label={sleepTimer.mode === 'off' ? 'مؤقت النوم' : `مؤقت النوم — ${label}`}
      >
        <Moon size={16} aria-hidden="true" />
        <span>{label}</span>
      </Button>

      <PlayerSheet
        open={open}
        onOpenChange={setOpen}
        title="مؤقت النوم"
        description="هنوقف الصوت لوحده مع تلاشي آخر 30 ثانية، ونحفظ مكانك. يمكنك الإلغاء في أي وقت."
      >

          {sleepTimer.mode !== 'off' && (
            <div className="mb-3 flex items-center justify-between gap-3 rounded-[14px] border border-accent/25 bg-accent/10 px-3.5 py-3">
              <span className="text-xs text-foreground">
                {sleepTimer.mode === 'end'
                  ? 'هيقف في نهاية الفصل الحالي'
                  : `فاضل ${formatDuration(sleepTimer.remainingSec)}`}
              </span>
              <Button type="button" variant="outline" size="sm" onClick={cancelSleepTimer}>
                إلغاء المؤقت
              </Button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2" role="group" aria-label="مدة مؤقت النوم">
            <Button
              type="button"
              variant={sleepTimer.mode === 'end' ? 'default' : 'secondary'}
              size="lg"
              className="text-xs"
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
                className="text-xs"
                onClick={() => choose('minutes', minutes)}
              >
                {minutes} دقيقة
              </Button>
            ))}
          </div>

          <div className="mt-4 border-t border-border pt-4">
            <label htmlFor="sleep-custom-minutes" className="mb-2 block text-xs text-muted-foreground">وقت مخصص (5–120 دقيقة)</label>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setCustomMinutes((value) => Math.max(5, value - 5))}
                aria-label="تقليل المدة 5 دقائق"
              >
                −
              </Button>
              <Input
                id="sleep-custom-minutes"
                type="number"
                min={5}
                max={120}
                step={5}
                value={customMinutes}
                dir="ltr"
                className="h-11 flex-1 text-center"
                onChange={(event) => setCustomMinutes(Math.min(120, Math.max(5, Number(event.target.value) || 5)))}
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
      </PlayerSheet>
    </>
  )
}
