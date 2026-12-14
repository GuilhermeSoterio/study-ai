import { useState } from 'react'
import { DownloadSimple, PuzzlePiece, Copy, Check } from '@phosphor-icons/react'
import manifest from '../../../extension/manifest.json'

// Página de configuração. Por enquanto: baixar/atualizar a extensão do QConcursos.
// O zip é gerado por `npm run pack:extension` (public/extension.zip) e servido
// pelo próprio site; a versão vem do manifest da pasta extension/.

const EXT_URL     = '/extension.zip'
const EXT_VERSION = manifest.version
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

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="shrink-0 w-6 h-6 rounded-full bg-primary/15 border border-primary/40 text-primary text-[11px] font-black flex items-center justify-center">{n}</span>
      <div className="text-[13px] text-text/90 leading-relaxed pt-0.5">{children}</div>
    </li>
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
              <h2 className="text-[15px] font-black text-text">Extensão do QConcursos</h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border border-success/40 bg-success/10 text-success">
                versão mais recente: v{EXT_VERSION}
              </span>
            </div>
            <p className="text-[12px] text-muted mt-0.5">
              Registra automaticamente as questões que você resolve no QConcursos.
            </p>
          </div>
        </div>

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
            <Step n={4}>Recarregue a página do QConcursos. Pronto.</Step>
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
    </div>
  )
}
