import { useState } from 'react'
import { useStore } from '@/store'
import logo from '@/assets/logo.png'
import { AkatsukiBackdrop } from '@/components/ui/AkatsukiBackdrop'

export function Login() {
  const signIn = useStore(s => s.signIn)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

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
        </form>
      </div>
    </div>
  )
}
