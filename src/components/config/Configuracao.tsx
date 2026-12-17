import { useEffect, useState } from 'react'
import { DownloadSimple, PuzzlePiece, Copy, Check, DeviceMobile, BellRinging } from '@phosphor-icons/react'
import { useInstallPrompt, isStandalone, isIOS, pushSupported, isPushOn, enablePush, disablePush } from '@/lib/pwa'
import { useStore } from '@/store'
import { timeAgo } from '@/lib/utils'
import { CURRENT_EXT_VERSION, extState, EXT_STATE_META, useExtensionHealth } from '@/lib/extensionHealth'

// Página de configuração: baixar/atualizar a extensão (QConcursos e Gran Questões).
// O zip é gerado por `npm run pack:extension` (public/extension.zip) e servido
// pelo próprio site; a versão vem do manifest da pasta extension/.

const EXT_URL     = '/extension.zip'
const EXT_VERSION = CURRENT_EXT_VERSION
const CHROME_EXT  = 'chrome://extensions'

function CopyChip({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch { /* sem permissão de área de transferência: o texto continua selecionável */ }
  }
  return (
    <button onClick={copy}
      title="Copiar"
      className="inline-flex items-center gap-1 font-mono text-[12px] px-2 py-0.5 rounded-sm border border-border bg-surface2 text-text hover:border-primary/50 select-all">
      {text}
      {copied ? <Check size={12} className="text-success" /> : <Copy size={12} className="text-muted" />}
    </button>
  )
}

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : ''

// Status da extensão deste usuário, a partir do sinal que ela manda ao abrir o
// QConcursos e a cada questão registrada.
function ExtStatus() {
  const hb = useExtensionHealth(useStore(s => s.userId))
  if (hb === undefined) return null
  const state = extState(hb)
  const meta  = EXT_STATE_META[state]
  const text =
    state === 'ok'
      ? <>Conectada na <strong>v{hb!.version}</strong>{hb!.last_ok_at ? <> · último registro {timeAgo(hb!.last_ok_at)}</> : <> · vista no site de questões {timeAgo(hb!.last_seen_at)}</>}</>
    : state === 'desatualizada'
      ? <>Você está na <strong>v{hb!.version}</strong>. Baixe a v{CURRENT_EXT_VERSION} abaixo e atualize.</>
    : state === 'com_erro'
      ? <>A última tentativa de registrar falhou ({fmt(hb!.last_error_at)}). Abra a extensão e clique em <strong>Reconectar</strong>; se continuar, baixe de novo abaixo.</>
      : hb
        ? <>Nenhum sinal desde {fmt(hb.last_seen_at)}. Se você estudou no QConcursos ou no Gran nesse período, a extensão pode estar desligada ou deslogada.</>
        : <>Ainda não recebemos sinal da sua extensão. Instale ou atualize para a v{CURRENT_EXT_VERSION} e abra uma questão no QConcursos ou no Gran.</>
  return (
    <div className="flex items-start gap-2.5 rounded-sm px-3 py-2.5 border"
      style={{ borderColor: `${meta.color}66`, background: state === 'ok' ? 'rgba(63,138,92,0.08)' : 'rgba(255,255,255,0.02)' }}>
      <span className="text-[16px] leading-none mt-0.5" aria-hidden="true">{meta.icon}</span>
      <div className="min-w-0">
        <div className="text-[12px] font-black" style={{ color: meta.color }}>{meta.label}</div>
        <div className="text-[12px] text-text/90">{text}</div>
        {state === 'com_erro' && hb?.last_error && (
          <div className="text-[10px] text-dim mt-1 font-mono break-all">{hb.last_error}</div>
        )}
      </div>
    </div>
  )
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="shrink-0 w-6 h-6 rounded-full bg-primary/15 border border-primary/40 text-primary text-[11px] font-black flex items-center justify-center">{n}</span>
      <div className="text-[13px] text-text/90 leading-relaxed pt-0.5">{children}</div>
    </li>
  )
}

// ── Instalar no celular ──────────────────────────────────────────────────────
function InstallCard() {
  const { canInstall, install } = useInstallPrompt()
  const installed = isStandalone()
  return (
    <section className="bg-surface border border-border rounded-card p-5 space-y-3">
      <div className="flex items-start gap-3">
        <div className="shrink-0 w-10 h-10 rounded-card bg-primary/15 border border-primary/30 flex items-center justify-center">
          <DeviceMobile size={22} className="text-primary" weight="duotone" />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-[15px] font-black text-text">Instalar no celular</h2>
          <p className="text-[12px] text-muted mt-0.5">Abre como aplicativo, com ícone na tela inicial e sem a barra do navegador.</p>
        </div>
      </div>
      {installed ? (
        <div className="text-[12px] font-bold text-success">✓ Você já está usando o app instalado.</div>
      ) : canInstall ? (
        <button onClick={install}
          className="w-full py-2.5 rounded-card font-bold text-[13px] text-white bg-gradient-to-r from-primary2 to-primary hover:brightness-110 transition">
          Instalar AkatPosse
        </button>
      ) : isIOS() ? (
        <ol className="space-y-2.5">
          <Step n={1}>Abra este site no <strong>Safari</strong>.</Step>
          <Step n={2}>Toque em <strong>Compartilhar</strong> (quadrado com seta para cima).</Step>
          <Step n={3}>Escolha <strong>Adicionar à Tela de Início</strong> e confirme.</Step>
        </ol>
      ) : (
        <p className="text-[12px] text-muted">
          No celular, abra este site no Chrome e use o menu <strong>⋮ → Instalar app</strong> (ou “Adicionar à tela inicial”).
        </p>
      )}
    </section>
  )
}

// ── Lembrete de sequência ────────────────────────────────────────────────────
function ReminderCard() {
  const [on,    setOn]    = useState<boolean | null>(null)
  const [busy,  setBusy]  = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { isPushOn().then(setOn) }, [])

  const supported = pushSupported()
  const needsInstall = isIOS() && !isStandalone()

  async function toggle() {
    setBusy(true)
    setError('')
    if (on) { await disablePush(); setOn(false) }
    else {
      const err = await enablePush()
      if (err) setError(err)
      else setOn(true)
    }
    setBusy(false)
  }

  return (
    <section className="bg-surface border border-border rounded-card p-5 space-y-3">
      <div className="flex items-start gap-3">
        <div className="shrink-0 w-10 h-10 rounded-card bg-warning/15 border border-warning/30 flex items-center justify-center">
          <BellRinging size={22} className="text-warning" weight="duotone" />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-[15px] font-black text-text">Lembrete de sequência</h2>
          <p className="text-[12px] text-muted mt-0.5">
            Às 21h30, se você ainda não estudou no dia e tem uma sequência de 2+ dias, avisamos antes dela zerar (o dia vira às 4h).
          </p>
        </div>
      </div>
      {needsInstall ? (
        <p className="text-[12px] text-muted">No iPhone, o lembrete só funciona com o app instalado (veja “Instalar no celular”). Depois abra pelo ícone e volte aqui.</p>
      ) : !supported ? (
        <p className="text-[12px] text-muted">Lembretes ainda não estão disponíveis neste navegador.</p>
      ) : (
        <button onClick={toggle} disabled={busy || on === null}
          className={`w-full py-2.5 rounded-card font-bold text-[13px] border transition-colors disabled:opacity-50 ${
            on ? 'border-success/50 bg-success/10 text-success' : 'border-warning/50 bg-warning/10 text-warning hover:bg-warning/15'
          }`}>
          {busy ? '…' : on ? '✓ Lembrete ativado neste aparelho · desativar' : '🔔 Ativar lembrete neste aparelho'}
        </button>
      )}
      {error && <p className="text-[12px] text-danger">{error}</p>}
    </section>
  )
}

export function Configuracao() {
  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div>
        <h1 className="text-[20px] font-black text-text">Configuração</h1>
        <p className="text-[12px] text-muted">Ferramentas e ajustes da sua conta.</p>
      </div>

      <section className="bg-surface border border-border rounded-card p-5 space-y-5">
        <div className="flex items-start gap-3">
          <div className="shrink-0 w-10 h-10 rounded-card bg-primary/15 border border-primary/30 flex items-center justify-center">
            <PuzzlePiece size={22} className="text-primary" weight="duotone" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-[15px] font-black text-text">Extensão do QConcursos e Gran</h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border border-success/40 bg-success/10 text-success">
                versão mais recente: v{EXT_VERSION}
              </span>
            </div>
            <p className="text-[12px] text-muted mt-0.5">
              Registra automaticamente as questões que você resolve no QConcursos e no Gran Questões.
            </p>
          </div>
        </div>

        <ExtStatus />

        <a href={EXT_URL} download={`extensao-v${EXT_VERSION}.zip`}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-card font-bold text-[14px] text-white bg-gradient-to-r from-primary2 to-primary hover:brightness-110 transition">
          <DownloadSimple size={18} weight="bold" />
          Baixar extensão v{EXT_VERSION}
        </a>

        <div className="space-y-2">
          <h3 className="text-[12px] font-black uppercase tracking-wider text-muted">Já tenho instalada: como atualizar</h3>
          <ol className="space-y-2.5">
            <Step n={1}>Baixe o arquivo pelo botão acima.</Step>
            <Step n={2}>
              Extraia o zip <strong>na mesma pasta</strong> onde a extensão já está, substituindo os arquivos
              (botão direito → Extrair tudo).
            </Step>
            <Step n={3}>
              No Chrome, abra <CopyChip text={CHROME_EXT} /> (cole na barra de endereço) e clique em
              <strong> ↻ recarregar</strong> no card da extensão.
            </Step>
            <Step n={4}>Recarregue a página do QConcursos ou do Gran. Pronto.</Step>
          </ol>
        </div>

        <details className="group">
          <summary className="cursor-pointer text-[12px] font-black uppercase tracking-wider text-muted hover:text-text">
            Primeira vez: como instalar
          </summary>
          <ol className="space-y-2.5 mt-3">
            <Step n={1}>Baixe o arquivo e extraia numa pasta que não vá ser apagada (ex.: Downloads ou Documentos).</Step>
            <Step n={2}>No Chrome, abra <CopyChip text={CHROME_EXT} /> e ligue o <strong>Modo do desenvolvedor</strong> (canto superior direito).</Step>
            <Step n={3}>Clique em <strong>Carregar sem compactação</strong> e escolha a pasta extraída (a que tem o arquivo <code>manifest.json</code> direto dentro).</Step>
            <Step n={4}>Fixe o ícone da extensão (quebra-cabeça → alfinete), clique nele e entre com o mesmo e-mail e senha daqui.</Step>
          </ol>
          <p className="text-[11px] text-dim mt-3">
            Não apague a pasta depois: o Chrome carrega a extensão direto dela. Se aparecer
            “manifesto está faltando”, a pasta escolhida tem uma subpasta: entre nela e selecione de novo.
          </p>
        </details>
      </section>

      <InstallCard />
      <ReminderCard />
    </div>
  )
}
