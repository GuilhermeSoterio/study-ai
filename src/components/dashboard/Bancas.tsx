import { SeasonScope } from '@/lib/seasonScope'
import { CURRENT_SEASON } from '@/lib/seasons'
import { BancaPanel } from './BancaPanel'

// Sub-página do Painel: análise por banca (saiu do Dashboard para enxugá-lo).
// Mesmo escopo do Dashboard: só a temporada atual.
export function Bancas() {
  return (
    <div className="space-y-4">
      <div>
        <div className="text-[22px] font-black text-text tracking-tight">Bancas</div>
        <div className="text-[12px] text-muted mt-0.5">
          Seu desempenho por banca{CURRENT_SEASON.start ? ` · ${CURRENT_SEASON.label}` : ''}
        </div>
      </div>
      <SeasonScope>
        <BancaPanel />
      </SeasonScope>
    </div>
  )
}
