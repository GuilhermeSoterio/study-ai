import { useEffect, useState } from 'react'
import { UsersThree, Copy, Check, WhatsappLogo, PencilSimple, SignIn } from '@phosphor-icons/react'
import logo from '@/assets/logo.png'
import { AkatsukiBackdrop } from '@/components/ui/AkatsukiBackdrop'
import { useToastStore } from '@/store/toastStore'
import {
  type MyGroup, createGroup, joinGroup, renameGroup, groupNameByCode,
  pendingInvite, clearInvite, inviteLink, whatsappInvite,
} from '@/lib/grupos'

/** Troca de grupo mexe em ranking, feed e perfis de todo o app: recarrega tudo na página do grupo. */
function goToGroupPage() {
  window.location.hash = '#/grupo'
  window.location.reload()
}

const input = 'w-full bg-surface2 border border-border rounded-sm px-3 py-2.5 text-sm text-text focus:outline-none focus:border-primary2'
const primaryBtn = 'w-full bg-gradient-to-r from-primary2 via-primary to-primary2 text-white font-bold uppercase tracking-widest py-2.5 rounded-sm hover:brightness-110 disabled:opacity-50 transition'

// ── Sem grupo: criar um ou entrar com código ──────────────────────────────────
export function GroupOnboarding() {
  const invite = pendingInvite()
  const [name, setName]   = useState('')
  const [code, setCode]   = useState(invite ?? '')
  const [busy, setBusy]   = useState<'create' | 'join' | null>(invite ? 'join' : null)
  const [error, setError] = useState('')

  // Veio por convite e ainda não tem grupo: entra direto (não perde nada)
  useEffect(() => {
    if (!invite) return
    joinGroup(invite).then(({ error }) => {
      clearInvite()
      if (error) { setError(error); setBusy(null) } else goToGroupPage()
    })
  }, [invite])

  async function onCreate(e: React.FormEvent) {
    e.preventDefault()
    setBusy('create'); setError('')
    const { error } = await createGroup(name)
    if (error) { setError(error); setBusy(null) } else goToGroupPage()
  }

  async function onJoin(e: React.FormEvent) {
    e.preventDefault()
    setBusy('join'); setError('')
    const { error } = await joinGroup(code)
    if (error) { setError(error); setBusy(null) } else goToGroupPage()
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-bg px-4 py-10">
      <AkatsukiBackdrop />
      <div className="relative z-10 w-full max-w-md space-y-5">
        <div className="text-center space-y-2">
          <img src={logo} alt="AkatPosse" className="w-16 mx-auto" />
          <h1 className="text-[22px] font-black text-text">Ninguém passa sozinho</h1>
          <p className="text-[13px] text-muted">
            No AkatPosse você estuda em grupo: ranking, títulos da semana e reações só entre vocês.
            Crie o seu e chame a galera, ou entre no grupo de alguém.
          </p>
        </div>

        {busy === 'join' && invite ? (
          <div className="bg-surface border border-border rounded-card p-6 text-center text-[13px] text-muted">Entrando no grupo…</div>
        ) : (
          <>
            <form onSubmit={onCreate} className="bg-surface border border-border rounded-card p-5 space-y-3">
              <h2 className="text-[14px] font-black text-text flex items-center gap-2">
                <UsersThree size={18} weight="fill" className="text-primary" /> Criar meu grupo
              </h2>
              <input value={name} onChange={e => setName(e.target.value)} maxLength={40} required
                placeholder="Nome do grupo (ex.: Rumo à SEFAZ)" className={input} />
              <button type="submit" disabled={!!busy} className={primaryBtn}>
                {busy === 'create' ? 'Criando…' : 'Criar grupo'}
              </button>
            </form>

            <form onSubmit={onJoin} className="bg-surface border border-border rounded-card p-5 space-y-3">
              <h2 className="text-[14px] font-black text-text flex items-center gap-2">
                <SignIn size={18} weight="bold" className="text-primary" /> Tenho um código de convite
              </h2>
              <input value={code} onChange={e => setCode(e.target.value.toUpperCase())} maxLength={12} required
                placeholder="Ex.: K7Q2MX" className={`${input} uppercase tracking-[0.3em] font-bold`} />
              <button type="submit" disabled={!!busy}
                className="w-full border border-primary/50 text-text font-bold uppercase tracking-widest py-2.5 rounded-sm hover:bg-primary/10 disabled:opacity-50 transition">
                {busy === 'join' ? 'Entrando…' : 'Entrar no grupo'}
              </button>
            </form>
          </>
        )}

        {error && <p className="text-danger text-sm text-center">{error}</p>}
      </div>
    </div>
  )
}

// ── Logado e já em um grupo, abriu um convite de outro ────────────────────────
export function InviteConfirm({ group }: { group: MyGroup }) {
  const [invite, setInvite] = useState(pendingInvite())
  const [target, setTarget] = useState<string | null>(null)
  const [busy, setBusy]     = useState(false)
  const [error, setError]   = useState('')

  useEffect(() => {
    if (!invite) return
    if (invite === group.code) { clearInvite(); setInvite(null); return }
    groupNameByCode(invite).then(n => {
      if (n) setTarget(n)
      else { clearInvite(); setInvite(null) }   // convite inválido: ignora
    })
  }, [invite, group.code])

  if (!invite || !target) return null

  const dismiss = () => { clearInvite(); setInvite(null) }
  async function accept() {
    setBusy(true); setError('')
    const { error } = await joinGroup(invite!)
    clearInvite()
    if (error) { setError(error); setBusy(false) } else goToGroupPage()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
      <div className="w-full max-w-sm bg-surface border border-border rounded-card p-6 space-y-4">
        <h2 className="text-[16px] font-black text-text">Entrar no grupo “{target}”?</h2>
        <p className="text-[13px] text-muted">
          Você está no grupo <strong className="text-text">{group.name}</strong>. Ao entrar no novo grupo, você sai deste:
          seu ranking, títulos e feed passam a ser com o pessoal de “{target}”. Seu histórico de estudo não muda.
        </p>
        {error && <p className="text-danger text-sm">{error}</p>}
        <div className="flex gap-2">
          <button onClick={dismiss} disabled={busy}
            className="flex-1 border border-border text-muted font-bold py-2.5 rounded-sm hover:text-text transition">Agora não</button>
          <button onClick={accept} disabled={busy}
            className="flex-1 bg-primary text-white font-bold py-2.5 rounded-sm hover:brightness-110 disabled:opacity-50 transition">
            {busy ? 'Entrando…' : 'Entrar'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Card "Meu grupo" (página Grupo) ───────────────────────────────────────────
export function MyGroupCard({ group, onChange }: { group: MyGroup; onChange: (g: MyGroup) => void }) {
  const addToast = useToastStore(s => s.addToast)
  const [copied, setCopied]   = useState(false)
  const [editing, setEditing] = useState(false)
  const [name, setName]       = useState(group.name)
  const [joining, setJoining] = useState(false)
  const [code, setCode]       = useState('')
  const [busy, setBusy]       = useState(false)
  const [error, setError]     = useState('')

  async function copy() {
    try {
      await navigator.clipboard.writeText(inviteLink(group.code))
      setCopied(true); setTimeout(() => setCopied(false), 2000)
    } catch { addToast('Não foi possível copiar. Copie o código: ' + group.code) }
  }

  async function saveName(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setError('')
    const { group: g, error } = await renameGroup(name)
    setBusy(false)
    if (error) setError(error)
    else if (g) { onChange(g); setEditing(false) }
  }

  async function join(e: React.FormEvent) {
    e.preventDefault()
    if (code.trim().toUpperCase() === group.code) { setError('Você já está nesse grupo.'); return }
    setBusy(true); setError('')
    const { error } = await joinGroup(code)
    if (error) { setError(error); setBusy(false) } else goToGroupPage()
  }

  return (
    <section className="bg-surface border border-primary/30 rounded-card p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        {editing ? (
          <form onSubmit={saveName} className="flex-1 flex gap-2">
            <input value={name} onChange={e => setName(e.target.value)} maxLength={40} autoFocus required className={input} />
            <button type="submit" disabled={busy} className="px-3 rounded-sm bg-primary text-white text-[12px] font-bold disabled:opacity-50">Salvar</button>
          </form>
        ) : (
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-dim">Meu grupo</div>
            <div className="flex items-center gap-2">
              <h2 className="text-[18px] font-black text-text truncate">{group.name}</h2>
              {group.is_owner && (
                <button onClick={() => setEditing(true)} title="Mudar o nome" className="text-muted hover:text-text">
                  <PencilSimple size={15} weight="bold" />
                </button>
              )}
            </div>
            <div className="text-[12px] text-muted">
              {group.members} {group.members === 1 ? 'membro' : 'membros'} · código{' '}
              <span className="font-bold tracking-[0.2em] text-text">{group.code}</span>
            </div>
          </div>
        )}
      </div>

      <div className="flex gap-2 flex-wrap">
        <a href={whatsappInvite(group)} target="_blank" rel="noopener noreferrer"
          className="flex items-center gap-1.5 text-[12px] font-bold px-3 py-2 rounded-sm bg-[#1f8f4e] text-white hover:brightness-110 transition">
          <WhatsappLogo size={16} weight="fill" /> Convidar no WhatsApp
        </a>
        <button onClick={copy}
          className="flex items-center gap-1.5 text-[12px] font-bold px-3 py-2 rounded-sm border border-border text-text hover:border-primary/50 transition">
          {copied ? <Check size={15} weight="bold" className="text-success" /> : <Copy size={15} weight="bold" />}
          {copied ? 'Link copiado!' : 'Copiar link de convite'}
        </button>
        <button onClick={() => { setJoining(j => !j); setError('') }}
          className="text-[12px] font-bold px-3 py-2 rounded-sm text-muted hover:text-text transition">
          Entrar em outro grupo
        </button>
      </div>

      {joining && (
        <form onSubmit={join} className="space-y-2 pt-1">
          <p className="text-[12px] text-muted">
            Ao entrar em outro grupo você sai de “{group.name}”. Seu histórico de estudo não muda.
          </p>
          <div className="flex gap-2">
            <input value={code} onChange={e => setCode(e.target.value.toUpperCase())} maxLength={12} required
              placeholder="Código" className={`${input} uppercase tracking-[0.3em] font-bold`} />
            <button type="submit" disabled={busy}
              className="px-4 rounded-sm bg-primary text-white text-[12px] font-bold disabled:opacity-50">{busy ? '…' : 'Entrar'}</button>
          </div>
        </form>
      )}
      {error && <p className="text-danger text-[12px]">{error}</p>}
    </section>
  )
}
