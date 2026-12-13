// Fogo do "Imparável": usado no Ranking (bloco da pessoa) e no resumo do dia.
// Estilos em index.css (.row-fire*, .row-on-fire, .onfire-chip).
//
// Visual "Brasa + Lava": um calor que sobe dos cantos de baixo e pulsa devagar,
// bolhas de magma deslizando pela base, uma linha incandescente no rodapé e
// brasas subindo. Sem chamas desenhadas, para não brigar com os números.

// Quem está há ON_FIRE_MIN+ dias seguidos estudando ganha o bloco pegando fogo.
export const ON_FIRE_MIN = 5

// Brasas subindo: posição (%), tamanho (px), duração (s), atraso (s), deriva
// horizontal (px) e altura da subida (px). Variadas para não parecer em fila.
const EMBERS: [number, number, number, number, number, number][] = [
  [2.0, 4, 4.1, 1.58, -14, 60],
  [39.3, 2, 2.93, 0.23, 10, 75],
  [76.6, 2, 2.37, 1.67, -10, 60],
  [17.9, 4, 2.32, 2.26, -10, 130],
  [55.2, 2, 3.35, 1.59, -10, 60],
  [92.5, 3, 2.78, 0.58, -14, 130],
  [33.8, 3, 3.32, 2.73, -14, 130],
  [71.1, 3, 2.94, 2.19, -14, 130],
  [12.4, 2, 3.44, 1.99, 10, 110],
  [49.7, 4, 3.13, 3.69, -6, 90],
  [87.0, 3, 3.79, 2.8, -10, 60],
  [28.3, 3, 3.25, 3.5, 16, 110],
  [65.6, 3, 3.42, 0.29, 10, 110],
  [6.9, 3, 3.71, 0.61, 6, 110],
  [44.2, 2, 4.12, 0.31, 10, 130],
  [81.5, 4, 2.88, 1.4, 6, 130],
  [22.8, 5, 2.34, 0.37, -6, 110],
  [60.1, 2, 2.32, 2.81, 16, 130],
  [97.4, 5, 2.77, 1.54, 16, 90],
  [38.7, 2, 4.08, 1.42, 10, 60],
  [76.0, 5, 2.32, 3.07, -10, 75],
  [17.3, 4, 2.98, 3.49, -14, 75],
  [54.6, 5, 3.0, 1.11, -10, 110],
  [91.9, 3, 3.61, 3.95, 16, 110],
  [33.2, 3, 2.5, 0.7, -10, 75],
  [70.5, 2, 3.17, 2.36, -6, 90],
]

export function RowFire({ className = '-z-10' }: { className?: string }) {
  return (
    <div className={`row-fire ${className}`} aria-hidden="true">
      <div className="row-fire-heat" />
      <div className="row-fire-lava" />
      <div className="row-fire-line" />
      {EMBERS.map(([left, size, dur, delay, dx, rise], i) => (
        <span
          key={i}
          className="row-fire-ember"
          style={{
            left: `${left}%`, width: size, height: size,
            animationDuration: `${dur}s`, animationDelay: `${delay}s`,
            ['--dx' as string]: `${dx}px`, ['--rise' as string]: `-${rise}px`,
          }}
        />
      ))}
    </div>
  )
}
