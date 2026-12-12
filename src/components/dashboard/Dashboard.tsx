import { useStats } from '@/hooks/useStats'
import { GoalCard } from './GoalCard'
import { StatCard } from './StatCard'
import { Heatmap } from './Heatmap'
import { DailyChart } from './DashboardCharts'
import { KpiPanel } from './KpiPanel'
import { BattleMap } from './BattleMap'
import { EditalCoverage } from './EditalCoverage'
import { TodayHero } from './TodayHero'
import { SeasonScope } from '@/lib/seasonScope'
import { CURRENT_SEASON } from '@/lib/seasons'

// A página inicial mostra só a temporada atual (o concurso anterior fica em
// Histórico). O escopo precisa envolver os componentes que leem sessões.
export function Dashboard() {
  return (
    <SeasonScope>
      <DashboardContent />
    </SeasonScope>
  )
}

function SeasonBadge() {
  if (!CURRENT_SEASON.start) return null
  const [y, m, d] = CURRENT_SEASON.start.split('-')
  return (
    <div className="flex items-center gap-2 text-[11px] text-muted px-0.5">
      <span className="font-black uppercase tracking-widest text-primary">{CURRENT_SEASON.label}</span>
      <span>· dados desde {d}/{m}/{y} · histórico completo em Estudo › Histórico</span>
    </div>
  )
}

function DashboardContent() {
  const { total, correct, weekTotal, monthTotal } = useStats()
  const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0

  return (
    <div className="space-y-3">

      <SeasonBadge />

      {/* ── HOJE: ponto focal ───────────────────────────────────────────────── */}
      <TodayHero />

      {/* ── PATENTE + MATÉRIAS ──────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-3 items-start">
        <GoalCard />
        <BattleMap />
      </div>

      {/* ── COBERTURA DO EDITAL ─────────────────────────────────────────────── */}
      <EditalCoverage />

      {/* ── NÚMEROS DA TEMPORADA ───────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatCard
          label="🎯 Acerto"
          value={`${accuracy}%`}
          sub={total > 0 ? `${correct.toLocaleString('pt-BR')} de ${total.toLocaleString('pt-BR')} questões` : undefined}
        />
        <StatCard label="📅 Semana" value={weekTotal} sub="questões nesta semana" />
        <StatCard label="📆 Mês"    value={monthTotal} sub="questões neste mês" />
      </div>

      {/* ── ANÁLISE ─────────────────────────────────────────────────────────── */}
      <KpiPanel />

      <DailyChart />

      <Heatmap />
    </div>
  )
}
