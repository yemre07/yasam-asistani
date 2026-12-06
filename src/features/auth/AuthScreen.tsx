import { useState, type FormEvent } from 'react'
import { ArrowRight, Lock, Mail } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { Button, Input, Segmented, Spinner } from '../../components/ui'

const trError = (msg: string) => {
  const m = msg.toLowerCase()
  if (m.includes('invalid login')) return 'E-posta veya şifre hatalı.'
  if (m.includes('email not confirmed')) return 'E-posta adresin henüz onaylanmamış. Gelen kutunu kontrol et.'
  if (m.includes('already registered')) return 'Bu e-posta ile zaten bir hesap var. Giriş yapmayı dene.'
  if (m.includes('password should be')) return 'Şifre en az 6 karakter olmalı.'
  if (m.includes('signups not allowed') || m.includes('signup is disabled')) return 'Yeni kayıtlar kapalı.'
  if (m.includes('rate limit')) return 'Çok fazla deneme yapıldı. Biraz sonra tekrar dene.'
  return msg
}

export function AuthScreen() {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw error
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin },
        })
        if (error) throw error
        if (!data.session) {
          setInfo('Kayıt alındı. E-postana gelen onay bağlantısına tıkladıktan sonra giriş yapabilirsin.')
          setMode('login')
        }
      }
    } catch (err) {
      setError(trError((err as Error).message))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="pt-safe flex min-h-full items-center justify-center px-5 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <img src="/icon.svg" alt="" className="mb-4 size-14 rounded-2xl" />
          <h1 className="text-2xl font-semibold tracking-tight">Yaşam Asistanı</h1>
          <p className="mt-1 text-sm text-ink-2">Rutin, antrenman, beslenme ve her gün yeni bir konu.</p>
        </div>

        <form onSubmit={submit} className="space-y-3 rounded-3xl border border-line bg-card p-5">
          <Segmented
            value={mode}
            onChange={(v) => (setMode(v), setError(null))}
            options={[
              { value: 'login', label: 'Giriş Yap' },
              { value: 'signup', label: 'Kayıt Ol' },
            ]}
          />
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-3" />
            <Input
              type="email"
              required
              autoComplete="email"
              placeholder="E-posta"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="pl-10"
            />
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-3" />
            <Input
              type="password"
              required
              minLength={6}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder="Şifre"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-10"
            />
          </div>

          {error && <p className="rounded-xl border border-bad/30 bg-bad/10 px-3 py-2 text-[13px] text-bad">{error}</p>}
          {info && <p className="rounded-xl border border-ok/30 bg-ok/10 px-3 py-2 text-[13px] text-ok">{info}</p>}

          <Button type="submit" variant="primary" className="w-full" disabled={busy}>
            {busy ? <Spinner className="border-bg/30 border-t-bg" /> : <ArrowRight />}
            {mode === 'login' ? 'Giriş Yap' : 'Hesap Oluştur'}
          </Button>
        </form>
        <p className="mt-4 text-center text-xs text-ink-3">Verilerin Supabase bulutunda şifreli oturumla saklanır.</p>
      </div>
    </div>
  )
}
