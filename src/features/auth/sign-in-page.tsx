import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeft, Mail, LogOut } from 'lucide-react'
import { useAuth } from '@/features/auth/auth-provider'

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

  if (loading) return <div className="page-loading">جارٍ التحميل…</div>

  if (user) {
    return (
      <section className="signin-page">
        <div className="signin-card">
          <p className="eyebrow">أصداء</p>
          <h1>أهلاً بيك، {profile?.name || user.email}</h1>
          <p className="signin-note">إنت داخل بالفعل.</p>
          <div className="signin-actions">
            <button type="button" className="primary-btn" onClick={() => navigate({ to: '/library' })}>
              افتح مكتبتي
            </button>
            <button type="button" className="secondary-btn" onClick={() => void signOut()}>
              <LogOut size={17} aria-hidden="true" />
              تسجيل الخروج
            </button>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="signin-page">
      <Link to="/" className="back-link">
        <ArrowLeft size={17} aria-hidden="true" />
        الرئيسية
      </Link>
      <div className="signin-card">
        <p className="eyebrow">أصداء</p>
        <h1>كمّل حكايتك</h1>
        <p className="signin-note">سجّل دخولك عشان تحفظ مكانك وتضيف للمفضلة والعلامات.</p>

        <button type="button" className="google-btn" onClick={() => void onGoogle()} disabled={busy !== null}>
          <span className="google-g" aria-hidden="true">G</span>
          {busy === 'google' ? 'جارٍ التحويل…' : 'الدخول بجوجل'}
        </button>

        <div className="divider"><span>أو</span></div>

        <form className="signin-form" onSubmit={(event) => void onMagicLink(event)}>
          <label htmlFor="signin-email">البريد الإلكتروني</label>
          <div className="input-with-icon">
            <Mail size={17} aria-hidden="true" />
            <input
              id="signin-email"
              type="email"
              autoComplete="email"
              placeholder="name@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              dir="ltr"
            />
          </div>
          <button type="submit" className="primary-btn" disabled={busy !== null || !email.trim()}>
            {busy === 'email' ? 'جارٍ الإرسال…' : 'أرسل لي رابط الدخول'}
          </button>
        </form>

        {message && <p className="form-success" role="status">{message}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
    </section>
  )
}
