import { useMemo } from 'react'
import { Bar } from 'react-chartjs-2'
import {
  Chart as ChartJS, CategoryScale, LinearScale,
  BarElement, Tooltip, Legend,
} from 'chart.js'
import { Card, CardLabel } from '@/components/ui/Card'
import { localDate, studyNow } from '@/lib/utils'
import { useTheme } from '@/hooks/useTheme'
import { useScopedSessionStats } from '@/lib/seasonScope'

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend)

function makeChartOptions(dark: boolean) {
  const tooltipBg   = dark ? '#161b22' : '#ffffff'
  const tooltipBdr  = dark ? '#30363d' : '#cbd5e1'
  const titleColor  = dark ? '#e6edf3' : '#0f172a'
  const bodyColor   = dark ? '#8b949e' : '#64748b'
  const gridColor   = dark ? 'rgba(48,54,61,0.5)' : '#cbd5e133'
  const tickColor   = dark ? '#8b949e' : '#64748b'
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: {
      backgroundColor: tooltipBg,
      borderColor: tooltipBdr,
      borderWidth: 1,
      titleColor,
      bodyColor,
    }},
    scales: {
      x: { grid: { color: gridColor }, ticks: { color: tickColor, font: { size: 10 } } },
      y: { grid: { color: gridColor }, ticks: { color: tickColor, font: { size: 10 } } },
    },
  } as const
}

export function DailyChart() {
  const sessionStats = useScopedSessionStats()
  const { dark } = useTheme()

  const chartData = useMemo(() => {
    const map: Record<string, number> = {}
    sessionStats.forEach(s => { map[s.date] = (map[s.date] ?? 0) + s.total })
    const labels: string[] = []
    const values: number[] = []
    const today = studyNow()
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today)
      d.setDate(d.getDate() - i)
      const key = localDate(d)
      labels.push(key.slice(5))
      values.push(map[key] ?? 0)
    }
    return {
      labels,
      datasets: [{ data: values, backgroundColor: '#c8202f', borderRadius: 4, hoverBackgroundColor: '#9a1622' }],
    }
  }, [sessionStats])

  return (
    <Card>
      <CardLabel>Questões por dia — 14 dias</CardLabel>
      <div className="h-36">
        <Bar data={chartData} options={makeChartOptions(dark)} />
      </div>
    </Card>
  )
}
