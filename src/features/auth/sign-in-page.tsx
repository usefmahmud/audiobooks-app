import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowRight, Mail, LogOut } from 'lucide-react'
import { useAuth } from '@/features/auth/auth-provider'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const submitMessageClass =
  'mt-3.5 rounded-[var(--radius-sm)] px-3 py-2.5 text-xs text-foreground'

export function SignInPage() {
  const { user, profile, loading, signInWithGoogle, sendMagicLink, signOut } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState<'google' | 'email' | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const next = new URLSearchParams(window.location.search).get('next') || '/'
  const safeNext = next.startsWith('/') && !next.startsWith('//') ? next : '/'

  async function onGoogle() {
    setError('')
    setBusy('google')
    try {
      await signInWithGoogle(safeNext)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء تسجيل الدخول بجوجل')
      setBusy(null)
    }
  }

  async function onMagicLink(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    setMessage('')
    setBusy('email')
    try {
      await sendMagicLink(email.trim(), safeNext)
      setMessage('بعتنالك رابط الدخول على الإيميل. افتح الرابط وهترجع تلقائيًا هنا.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إرسال رابط الدخول')
    } finally {
      setBusy(null)
    }
  }

  if (loading) return <div className="py-12 text-muted-foreground">جارٍ التحميل…</div>

  if (user) {
    return (
      <section className="analytics-block mx-auto mt-6 max-w-[460px] px-1">
        <Card className="p-7 shadow-[var(--shadow-soft)]">
          <p className="mb-2.5 text-xs font-semibold text-accent-text">حسابك</p>
          <h1 className="mb-2 line-clamp-2 max-md:min-h-[63px] font-display text-[clamp(25px,5vw,34px)] leading-[1.25]">
            أهلاً بيك، {profile?.name || user.email}
          </h1>
          <p className="mb-[22px] text-muted-foreground">إنت داخل بالفعل.</p>
          <div className="flex flex-col gap-2.5">
            <Button
              type="button"
              className="h-12 w-full"
              onClick={() => {
                if (safeNext !== '/') window.location.assign(safeNext)
                else navigate({ to: '/library' })
              }}
            >
              {safeNext !== '/' ? 'كمّل لصفحتك' : 'افتح مكتبتي'}
            </Button>
            <Button type="button" variant="secondary" className="h-12 w-full gap-[9px] [&_svg]:size-[17px]" onClick={() => void signOut()}>
              <LogOut size={17} aria-hidden="true" />
              تسجيل الخروج
            </Button>
          </div>
        </Card>
      </section>
    )
  }

  return (
    <section className="analytics-block mx-auto mt-6 max-w-[460px] px-1">
      <Link to="/" className="mb-2.5 inline-flex min-h-11 items-center gap-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground">
        <ArrowRight size={17} aria-hidden="true" />
        الرئيسية
      </Link>
      <Card className="p-7 shadow-[var(--shadow-soft)]">
        <p className="mb-2.5 text-xs font-semibold text-accent-text">أهلاً بيك</p>
        <h1 className="mb-2 font-display text-[clamp(25px,5vw,34px)] leading-[1.25]">كمّل حكايتك</h1>
        <p className="mb-[22px] text-pretty text-muted-foreground">سجّل دخولك عشان تحفظ مكانك والمفضلة والعلامات.</p>

        <Button
          type="button"
          className="h-12 w-full gap-[9px] bg-foreground text-background hover:bg-foreground/90"
          onClick={() => void onGoogle()}
          disabled={busy !== null}
        >
          <span className="grid size-[23px] place-items-center rounded-full bg-primary font-display text-sm text-primary-foreground" aria-hidden="true">G</span>
          {busy === 'google' ? 'جارٍ التحويل…' : 'الدخول بجوجل'}
        </Button>

        <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" aria-hidden="true" />
          <span>أو</span>
          <span className="h-px flex-1 bg-border" aria-hidden="true" />
        </div>

        <form className="flex flex-col gap-2" onSubmit={(event) => void onMagicLink(event)}>
          <Label htmlFor="signin-email" className="mb-0.5 text-xs font-semibold">البريد الإلكتروني</Label>
          <div className="flex h-12 items-center gap-2 rounded-[var(--radius-md)] border border-border bg-background px-3.5 text-muted-foreground transition-[border-color,box-shadow] focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30">
            <Mail size={17} aria-hidden="true" className="shrink-0" />
            <Input
              id="signin-email"
              type="email"
              autoComplete="email"
              placeholder="name@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              dir="ltr"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="send"
              className="h-full flex-1 border-0 bg-transparent p-0 focus-visible:border-transparent focus-visible:ring-0 max-[760px]:text-base"
            />
          </div>
          <Button type="submit" className="mt-1 h-12 w-full" disabled={busy !== null || !email.trim()}>
            {busy === 'email' ? 'جارٍ الإرسال…' : 'أرسل لي رابط الدخول'}
          </Button>
        </form>

        {message && (
          <p className={`${submitMessageClass} bg-[color-mix(in_srgb,var(--accent)_15%,transparent)]`} role="status">{message}</p>
        )}
        {error && (
          <p className={`${submitMessageClass} bg-[color-mix(in_srgb,#ff5a5a_18%,transparent)]`} role="alert">{error}</p>
        )}
      </Card>
    </section>
  )
}
