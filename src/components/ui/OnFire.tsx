import { useId } from 'react'

// Fogo do "Imparável": usado no Ranking (bloco da pessoa) e no resumo do dia.
// Estilos em index.css (.row-fire*, .row-on-fire, .onfire-chip).

// Quem está há ON_FIRE_MIN+ dias seguidos estudando ganha o bloco pegando fogo.
export const ON_FIRE_MIN = 5

// Línguas de fogo ao longo da base do bloco: posição (%), largura, altura, atraso
const FIRE_TONGUES = [
  [2, 9, 62, 0.0], [9, 12, 88, 0.35], [18, 8, 55, 0.7], [25, 13, 96, 0.15], [35, 9, 66, 0.55],
  [43, 12, 82, 0.25], [52, 8, 58, 0.8], [59, 13, 92, 0.05], [69, 9, 64, 0.45], [77, 12, 86, 0.3],
  [86, 9, 60, 0.65], [92, 11, 80, 0.1],
] as const

export function RowFire({ className = '-z-10' }: { className?: string }) {
  const uid = useId().replace(/:/g, '')
  return (
    <div className={`row-fire ${className}`} aria-hidden="true">
      <div className="row-fire-glow" />
      <svg className="row-fire-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs>
          <linearGradient id={`rf${uid}`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%"   stopColor="#ff3d00" stopOpacity="0.85" />
            <stop offset="45%"  stopColor="#ff8a1f" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#ffd25a" stopOpacity="0" />
          </linearGradient>
        </defs>
        {FIRE_TONGUES.map(([x, w, h, d], i) => (
          <path
            key={i}
            className="row-fire-tongue"
            style={{ animationDelay: `${d}s`, animationDuration: `${0.9 + (i % 4) * 0.18}s` }}
            fill={`url(#rf${uid})`}
            d={`M${x} 100 C${x} ${100 - h * 0.45} ${x + w * 0.2} ${100 - h * 0.7} ${x + w / 2} ${100 - h} C${x + w * 0.8} ${100 - h * 0.7} ${x + w} ${100 - h * 0.45} ${x + w} 100 Z`}
          />
        ))}
      </svg>
      {[8, 22, 37, 51, 66, 80, 93].map((left, i) => (
        <span key={i} className="row-fire-ember" style={{ left: `${left}%`, animationDelay: `${(i * 0.37) % 2}s` }} />
      ))}
    </div>
  )
}

