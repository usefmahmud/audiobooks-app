import { useEffect, useState } from 'react'
import { Bell, BellOff } from 'lucide-react'
import { useAuth } from '@/features/auth'
import { Button } from '@/components/ui/button'
import { useToast } from '@/components/ui/toast'
import { track } from '@/features/analytics'
import { disablePush, enablePush, getPushSubscription, isPushSupported, pushPermission } from '@/features/notifications/push'

export function PushToggle() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [enabled, setEnabled] = useState(false)
  const [busy, setBusy] = useState(false)
  const [supported, setSupported] = useState(true)

  useEffect(() => {
    if (!user) return
    if (!isPushSupported()) { setSupported(false); return }
    let cancelled = false
    void getPushSubscription().then((sub) => { if (!cancelled) setEnabled(Boolean(sub)) }).catch(() => undefined)
    return () => { cancelled = true }
  }, [user])

  if (!user) return null
  if (!supported) return null

  async function toggle() {
    if (!user) return
    setBusy(true)
    try {
      if (enabled) {
        await disablePush(user.id)
        setEnabled(false)
        track('push_disabled')
      } else {
        await enablePush(user.id)
        setEnabled(true)
        track('push_enabled')
        showToast('الإشعارات اتفعلت على الجهاز ده.')
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تحديث الإشعارات.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-border bg-card px-3 py-2.5">
      <div className="min-w-0">
        <p className="m-0 text-xs font-semibold">إشعارات الجديد</p>
        <p className="m-0 mt-0.5 text-[11px] text-muted-foreground">
          {enabled ? 'مفعّلة على الجهاز ده.' : pushPermission() === 'denied' ? 'مرفوضة من إعدادات المتصفح.' : 'فعّلها عشان نبلغك بالإصدارات الجديدة.'}
        </p>
      </div>
      <Button type="button" variant={enabled ? 'outline' : 'secondary'} size="sm" className="h-10 shrink-0 gap-1.5 text-xs" disabled={busy || pushPermission() === 'denied'} onClick={() => void toggle()}>
        {enabled ? <BellOff size={15} /> : <Bell size={15} />}
        {enabled ? 'إيقاف' : 'تفعيل'}
      </Button>
    </div>
  )
}
