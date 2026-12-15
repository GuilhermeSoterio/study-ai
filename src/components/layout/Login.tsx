import { useState } from 'react'
import { useStore } from '@/store'
import { supabase, RECOVERY_LINK_ERROR } from '@/lib/supabase'
import logo from '@/assets/logo.png'
import { AkatsukiBackdrop } from '@/components/ui/AkatsukiBackdrop'

export function Login() {
  const signIn = useStore(s => s.signIn)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  // "Esqueci minha senha": manda o link de recuperação por e-mail
  const [forgot,  setForgot]  = useState(false)
  const [sent,    setSent]    = useState(false)

  async function sendReset(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/`,
    })
    setLoading(false)
    // Resposta neutra: não revela se o e-mail tem conta
    if (error && /rate|seconds/i.test(error.message)) setError('Aguarde um minuto antes de pedir outro link.')
    else setSent(true)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    const err = await signIn(email, password)
    if (err) {
      setError(err)
      setLoading(false)
    }
    // loadAll é chamado automaticamente pelo onAuthStateChange em App.tsx
    // quando o evento SIGNED_IN dispara — não precisa chamar aqui
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-bg px-4">
      <AkatsukiBackdrop />
      <div
        className="aka-stripe relative z-10 overflow-hidden bg-surface border border-border rounded-card p-8 w-full max-w-sm space-y-6"
        style={{ boxShadow: '0 0 0 1px rgba(200,32,47,0.12), 0 30px 80px -30px rgba(200,32,47,0.45)' }}
      >
        <div className="text-center flex flex-col items-center gap-3">
          <img
            src={logo}
            alt="AkatPosse"
            style={{
              width: 80,
              height: 'auto',
              animation: 'logo-float 3.2s ease-in-out infinite, logo-glow 3.2s ease-in-out infinite',
            }}
          />
          <div>
            <div className="gradient-text text-3xl font-black mb-0.5">AkatPosse</div>
            <div className="text-muted text-sm">Um novo amanhecer rumo à posse</div>
            <div className="mt-2 text-[10px] font-bold uppercase tracking-[0.35em] text-akatsuki/80">暁 · Akatsuki</div>
          </div>
        </div>

        {RECOVERY_LINK_ERROR && !forgot && (
          <p className="text-[12px] text-warning border border-warning/30 bg-warning/10 rounded-sm px-3 py-2">
            Esse link de recuperação expirou ou já foi usado. Peça um novo em “Esqueci minha senha”.
          </p>
        )}

        {forgot ? (
          sent ? (
            <div className="space-y-4 text-center">
              <p className="text-[13px] text-text/90">
                Se existir uma conta com <strong>{email}</strong>, você vai receber um e-mail com o link para criar uma nova senha.
                Confira também o spam.
              </p>
              <button onClick={() => { setForgot(false); setSent(false) }}
                className="text-[12px] font-bold text-primary hover:underline">← Voltar para o login</button>
            </div>
          ) : (
            <form onSubmit={sendReset} className="space-y-4">
              <p className="text-[12px] text-muted">Digite o e-mail da sua conta. Enviaremos um link para você criar uma nova senha.</p>
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-widest text-muted">E-mail</label>
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} autoFocus
                  className="w-full bg-surface2 border border-border rounded-sm px-3 py-2.5 text-sm text-text focus:outline-none focus:border-primary2" required />
              </div>
              {error && <p className="text-danger text-sm">{error}</p>}
              <button type="submit" disabled={loading}
                className="w-full bg-gradient-to-r from-primary2 via-primary to-primary2 text-white font-bold uppercase tracking-widest py-2.5 rounded-sm hover:brightness-110 disabled:opacity-50 transition">
                {loading ? 'Enviando…' : 'Enviar link'}
              </button>
              <button type="button" onClick={() => { setForgot(false); setError('') }}
                className="w-full text-[12px] text-muted hover:text-text">← Voltar para o login</button>
            </form>
          )
        ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-widest text-muted">E-mail</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full bg-surface2 border border-border rounded-sm px-3 py-2.5 text-sm text-text focus:outline-none focus:border-primary2"
              required
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-widest text-muted">Senha</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full bg-surface2 border border-border rounded-sm px-3 py-2.5 text-sm text-text focus:outline-none focus:border-primary2"
              required
            />
          </div>

          {error && <p className="text-danger text-sm">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-primary2 via-primary to-primary2 text-white font-bold uppercase tracking-widest py-2.5 rounded-sm shadow-[0_8px_24px_-8px_rgba(200,32,47,0.7)] hover:brightness-110 disabled:opacity-50 transition"
          >
            {loading ? 'Entrando…' : 'Entrar'}
          </button>
          <button type="button" onClick={() => { setForgot(true); setError('') }}
            className="w-full text-[12px] text-muted hover:text-text">
            Esqueci minha senha
          </button>
        </form>
        )}
      </div>
    </div>
  )
}
