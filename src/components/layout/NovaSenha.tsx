import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import logo from '@/assets/logo.png'
import { AkatsukiBackdrop } from '@/components/ui/AkatsukiBackdrop'

// Tela de nova senha, aberta pelo link de "esqueci minha senha". O link já
// autentica o usuário; aqui ele só define a senha nova.
export function NovaSenha({ onDone }: { onDone: () => void }) {
  const [pass,    setPass]    = useState('')
  const [pass2,   setPass2]   = useState('')
  const [error,   setError]   = useState('')
  const [saving,  setSaving]  = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (pass.length < 6)  return setError('A senha precisa ter pelo menos 6 caracteres.')
    if (pass !== pass2)   return setError('As senhas não são iguais.')
    setSaving(true)
    setError('')
    const { error } = await supabase.auth.updateUser({ password: pass })
    setSaving(false)
    if (error) return setError(error.message.includes('different')
      ? 'A nova senha precisa ser diferente da anterior.'
      : 'Não foi possível salvar. Peça um novo link e tente de novo.')
    onDone()
  }

  const input = 'w-full bg-surface2 border border-border rounded-sm px-3 py-2.5 text-sm text-text focus:outline-none focus:border-primary2'
  return (
    <div className="relative min-h-screen flex items-center justify-center bg-bg px-4">
      <AkatsukiBackdrop />
      <form onSubmit={submit}
        className="aka-stripe relative z-10 bg-surface border border-border rounded-card p-8 w-full max-w-sm space-y-5">
        <div className="text-center flex flex-col items-center gap-2">
          <img src={logo} alt="AkatPosse" style={{ width: 56, height: 'auto' }} />
          <div className="text-[18px] font-black text-text">Defina sua nova senha</div>
          <div className="text-[12px] text-muted">Depois é só entrar com ela no app e na extensão.</div>
        </div>
        <div className="space-y-1.5">
          <label className="text-[11px] font-bold uppercase tracking-widest text-muted">Nova senha</label>
          <input type="password" autoComplete="new-password" value={pass} onChange={e => setPass(e.target.value)} className={input} required autoFocus />
        </div>
        <div className="space-y-1.5">
          <label className="text-[11px] font-bold uppercase tracking-widest text-muted">Repita a senha</label>
          <input type="password" autoComplete="new-password" value={pass2} onChange={e => setPass2(e.target.value)} className={input} required />
        </div>
        {error && <p className="text-danger text-sm">{error}</p>}
        <button type="submit" disabled={saving}
          className="w-full bg-gradient-to-r from-primary2 via-primary to-primary2 text-white font-bold uppercase tracking-widest py-2.5 rounded-sm hover:brightness-110 disabled:opacity-50 transition">
          {saving ? 'Salvando…' : 'Salvar senha'}
        </button>
      </form>
    </div>
  )
}
