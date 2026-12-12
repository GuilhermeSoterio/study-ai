import type { CSSProperties } from 'react'

/**
 * Ambiente Akatsuki: nuvens vermelhas flutuando ao fundo, brilho de "amanhecer"
 * (暁 = akatsuki = amanhecer) e o kanji como marca d'água. Puramente decorativo:
 * fica atrás do conteúdo e não recebe cliques.
 */
export function AkaCloud({ size = 160, className = '', style }: {
  size?: number
  className?: string
  style?: CSSProperties
}) {
  return (
    <svg
      viewBox="0 0 200 110"
      width={size}
      height={size * 0.55}
      className={className}
      style={style}
      aria-hidden="true"
    >
      {/* contorno branco + preto, como a nuvem do manto */}
      <path
        d="M30 96 C8 96 4 70 22 62 C14 40 40 26 58 38 C62 14 96 6 112 26 C124 10 156 14 158 40 C182 36 198 60 184 78 C196 94 180 100 168 96 Z"
        fill="currentColor"
        stroke="rgb(var(--color-bg))"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      {/* espirais internas */}
      <g fill="none" stroke="rgb(var(--color-bg))" strokeWidth="5" strokeLinecap="round">
        <path d="M52 82 c-10 0 -12 -14 -2 -15 c7 -1 8 8 2 8" />
        <path d="M92 70 c-12 -2 -10 -22 4 -20 c10 2 9 14 0 13" />
        <path d="M140 76 c-11 0 -12 -16 -1 -17 c8 0 9 10 2 10" />
      </g>
    </svg>
  )
}

// Nuvens atravessando a tela da esquerda para a direita, em velocidades
// diferentes (as menores, "mais longe", vão mais devagar). `at` = fração do
// trajeto já percorrida ao abrir, para não começarem todas juntas na borda.
const CLOUDS = [
  { top: '8%',  size: 220, dur: 70,  at: 0.62 },
  { top: '34%', size: 170, dur: 85,  at: 0.05 },
  { top: '58%', size: 140, dur: 95,  at: 0.80 },
  { top: '80%', size: 190, dur: 75,  at: 0.35 },
  { top: '18%', size: 90,  dur: 120, at: 0.25 },
  { top: '46%', size: 110, dur: 105, at: 0.50 },
]

export function AkatsukiBackdrop() {
  return (
    <div className="aka-backdrop" aria-hidden="true">
      {CLOUDS.map((c, i) => (
        <AkaCloud
          key={i}
          size={c.size}
          className="aka-cloud"
          style={{ top: c.top, animationDuration: `${c.dur}s`, animationDelay: `${-c.dur * c.at}s` }}
        />
      ))}
      <span className="aka-kanji">暁</span>
    </div>
  )
}
