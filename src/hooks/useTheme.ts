import { useState, useEffect } from 'react'

const LS_KEY = 'newage_theme'

const VARS = {
  light: {
    '--color-bg':       '246 242 241',
    '--color-surface':  '255 255 255',
    '--color-surface2': '250 247 246',
    '--color-surface3': '236 227 226',
    '--color-border':   '221 207 206',
    '--color-text':     '26 16 18',
    '--color-muted':    '122 104 107',
    '--color-dim':      '165 148 150',
  },
  dark: {
    '--color-bg':       '11 8 9',
    '--color-surface':  '21 16 18',
    '--color-surface2': '14 10 11',
    '--color-surface3': '34 25 28',
    '--color-border':   '56 40 44',
    '--color-text':     '240 232 233',
    '--color-muted':    '160 142 145',
    '--color-dim':      '118 101 104',
  },
} as const

function applyTheme(dark: boolean) {
  const root = document.documentElement
  const vars = dark ? VARS.dark : VARS.light
  for (const [k, v] of Object.entries(vars)) {
    root.style.setProperty(k, v)
  }
  root.classList.toggle('dark', dark)
}

function getInitial(): boolean {
  const saved = localStorage.getItem(LS_KEY)
  if (saved !== null) return saved === 'dark'
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export function useTheme() {
  const [dark, setDark] = useState<boolean>(getInitial)

  useEffect(() => {
    applyTheme(dark)
    localStorage.setItem(LS_KEY, dark ? 'dark' : 'light')
  }, [dark])

  return { dark, toggle: () => setDark(d => !d) }
}
