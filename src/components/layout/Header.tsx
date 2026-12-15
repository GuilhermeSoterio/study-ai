import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  House, BookOpen, Sword,
  SquaresFour, Notebook,
  CalendarBlank,
  BookBookmark, Medal, UserCircle,
  Sun, Moon, SignOut, Trophy, Crown, Bank, Brain, Lightning, ListChecks, ShieldCheck, Gear, UsersThree,
  type Icon,
} from '@phosphor-icons/react'
import { useStore } from '@/store'
import { useTheme } from '@/hooks/useTheme'
import { useIsAdmin } from '@/lib/admin'
import logoMini from '@/assets/logo-mini.png'
import { AkaCloud } from '@/components/ui/AkatsukiBackdrop'

type NavItem = { path: string; label: string; Icon: Icon }
// prefixes: rotas extras que também ativam o grupo (ex.: /perfil/:id → Ranking)
// short: rótulo curto na barra inferior do celular
type Group   = { id: string; label: string; short?: string; Icon: Icon; items: NavItem[]; prefixes?: string[] }

const GROUPS: Group[] = [
  {
    id: 'painel',
    label: 'Painel',
    Icon: House,
    items: [
      { path: '/dashboard', label: 'Dashboard', Icon: SquaresFour },
      { path: '/bancas',    label: 'Bancas',    Icon: Bank        },
    ],
  },
  {
    id: 'estudo',
    label: 'Estudo',
    Icon: BookOpen,
    items: [
      { path: '/conceitos', label: 'Conceitos', Icon: Brain     },
      { path: '/questoes',  label: 'Questões',  Icon: ListChecks},
      { path: '/notas',     label: 'Caderno',   Icon: Notebook  },
      { path: '/historico', label: 'Histórico', Icon: CalendarBlank },
    ],
  },
  {
    id: 'evolucao',
    label: 'Evolução',
    Icon: Sword,
    items: [
      { path: '/rankcards',  label: 'EloCards',   Icon: Lightning    },
      { path: '/materias',   label: 'Matérias',   Icon: BookBookmark },
      { path: '/patentes',   label: 'Patentes',   Icon: Medal        },
      { path: '/personagem', label: 'Personagem', Icon: UserCircle   },
    ],
  },
  {
    id: 'conquistas',
    label: 'Conquistas',
    Icon: Crown,
    items: [
      { path: '/conquistas', label: 'Conquistas', Icon: Crown },
    ],
  },
  {
    id: 'grupo',
    label: 'Grupo',
    Icon: UsersThree,
    items: [
      { path: '/grupo', label: 'Grupo', Icon: UsersThree },
    ],
  },
  {
    id: 'ranking',
    label: 'Ranking',
    Icon: Trophy,
    items: [
      { path: '/ranking', label: 'Ranking', Icon: Trophy },
    ],
    prefixes: ['/perfil/'],
  },
  {
    id: 'config',
    label: 'Configuração',
    short: 'Config',
    Icon: Gear,
    items: [
      { path: '/configuracao', label: 'Configuração', Icon: Gear },
    ],
  },
]

export function Header() {
  const navigate             = useNavigate()
  const { pathname }         = useLocation()
  const signOut              = useStore(s => s.signOut)
  const { dark, toggle }     = useTheme()
  const [mobileMenu, setMobileMenu] = useState<string | null>(null)
  const isAdmin = useIsAdmin(useStore(s => s.userId))

  // Administrador: item extra no grupo Painel, só para quem está em app_admins
  const groups = isAdmin
    ? GROUPS.map(g => g.id === 'painel'
        ? { ...g, items: [...g.items, { path: '/admin', label: 'Admin', Icon: ShieldCheck }] }
        : g)
    : GROUPS

  const activeGroup = groups.find(g =>
    g.items.some(item => item.path === pathname) ||
    g.prefixes?.some(p => pathname.startsWith(p)),
  ) ?? groups[0]

  useEffect(() => { setMobileMenu(null) }, [pathname])

  return (
    <>
      {/* ── Desktop sidebar (hidden on mobile) ───────────────────── */}
      <aside className="hidden md:flex shrink-0 sticky top-0 h-screen z-40">

        {/* ── Rail ──────────────────────────────────────────────── */}
        <div className="aka-stripe relative w-14 flex flex-col border-r border-border bg-surface">

          <div className="flex flex-col items-center justify-center gap-1 py-3.5 shrink-0">
            <img
              src={logoMini}
              alt="AkatPosse"
              className="h-6 w-auto"
              style={{ filter: 'drop-shadow(0 0 6px rgba(200,32,47,0.55))' }}
            />
            <span className="aka-title text-[11px] leading-none text-akatsuki select-none" title="Akatsuki — amanhecer">暁</span>
          </div>

          <div className="h-px bg-border mx-2 shrink-0" />

          <nav className="flex-1 flex flex-col gap-0.5 px-1.5 py-2 overflow-y-auto">
            {groups.map(group => {
              const isActive = activeGroup.id === group.id
              return (
                <button
                  key={group.id}
                  onClick={() => { if (!isActive) navigate(group.items[0].path) }}
                  className={`flex flex-col items-center gap-1 w-full py-2.5 px-1 rounded-lg transition-all ${isActive ? 'aka-active' : ''}`}
                  style={isActive ? { background: 'rgba(200,32,47,0.16)' } : {}}
                  onMouseEnter={e => { if (!isActive) (e.currentTarget as HTMLElement).style.background = 'rgb(var(--color-surface2))' }}
                  onMouseLeave={e => { if (!isActive) (e.currentTarget as HTMLElement).style.background = '' }}
                >
                  <group.Icon
                    size={20}
                    weight={isActive ? 'fill' : 'regular'}
                    color={isActive ? '#c8202f' : 'rgb(var(--color-muted))'}
                  />
                  <span
                    className="leading-tight text-center w-full select-none"
                    style={{ fontSize: '9px', color: isActive ? '#c8202f' : 'rgb(var(--color-muted))' }}
                  >
                    {group.label}
                  </span>
                </button>
              )
            })}
          </nav>

          <div className="h-px bg-border mx-2 shrink-0" />

          <div className="flex flex-col gap-1 px-1.5 py-2.5 shrink-0">
            <button
              onClick={toggle}
              className="flex items-center justify-center w-full h-9 rounded-lg border border-border text-muted hover:text-text hover:border-primary transition-all"
              title={dark ? 'Modo claro' : 'Modo escuro'}
            >
              {dark
                ? <Sun size={16} weight="fill" />
                : <Moon size={16} weight="fill" />
              }
            </button>
            <button
              onClick={signOut}
              className="flex items-center justify-center w-full h-9 rounded-lg border border-border text-muted hover:text-danger hover:border-danger/50 transition-all"
              title="Sair"
            >
              <SignOut size={16} weight="bold" />
            </button>
          </div>

        </div>

        {/* ── Second panel ──────────────────────────────────────── */}
        <div className="aka-stripe relative w-44 flex flex-col border-r border-border bg-surface2 overflow-hidden">
          <AkaCloud size={150} className="absolute -bottom-4 -left-6 text-akatsuki opacity-[0.10] pointer-events-none" />

          <div className="flex items-center gap-2.5 px-4 py-4 shrink-0">
            <activeGroup.Icon size={18} weight="fill" color="#c8202f" />
            <span className="text-sm font-bold text-text">{activeGroup.label}</span>
          </div>

          <div className="h-px bg-border mx-3 shrink-0" />

          <nav className="flex-1 flex flex-col gap-0.5 px-2 py-3 overflow-y-auto">
            {activeGroup.items.map(item => {
              const isActive = pathname === item.path
              return (
                <button
                  key={item.path}
                  onClick={() => navigate(item.path)}
                  className="flex items-center gap-2.5 w-full px-3 py-2 rounded-lg text-sm transition-all"
                  style={
                    isActive
                      ? { background: 'rgba(200,32,47,0.13)', color: '#c8202f', fontWeight: 600 }
                      : { color: 'rgb(var(--color-muted))' }
                  }
                  onMouseEnter={e => { if (!isActive) (e.currentTarget as HTMLElement).style.background = 'rgb(var(--color-surface3))' }}
                  onMouseLeave={e => { if (!isActive) (e.currentTarget as HTMLElement).style.background = '' }}
                >
                  <item.Icon
                    size={16}
                    weight={isActive ? 'fill' : 'regular'}
                    color={isActive ? '#c8202f' : 'rgb(var(--color-muted))'}
                    className="shrink-0"
                  />
                  <span className="flex-1 text-left">{item.label}</span>
                  {isActive && (
                    <span className="text-xs shrink-0" style={{ color: '#c8202f' }}>›</span>
                  )}
                </button>
              )
            })}
          </nav>

          <div className="relative px-4 pb-4 pt-2 shrink-0 select-none">
            <div className="text-[9px] font-bold uppercase tracking-[0.3em] text-dim">暁 · Akatsuki</div>
            <div className="text-[10px] text-muted italic leading-snug mt-0.5">Um novo amanhecer rumo à posse</div>
          </div>

        </div>

      </aside>

      {/* ── Mobile sub-menu panel ────────────────────────────────── */}
      {mobileMenu && (() => {
        const group = groups.find(g => g.id === mobileMenu)!
        return (
          <>
            <div
              className="md:hidden fixed inset-0 z-40 bg-black/40"
              onClick={() => setMobileMenu(null)}
            />
            <div className="md:hidden fixed bottom-16 left-0 right-0 z-50 bg-surface border-t border-border shadow-2xl rounded-t-2xl">
              <div className="flex items-center gap-2 px-4 py-3 border-b border-border/60">
                <group.Icon size={16} weight="fill" color="#c8202f" />
                <span className="text-sm font-semibold text-text">{group.label}</span>
              </div>
              <div className="grid grid-cols-3 gap-1 p-3 pb-4">
                {group.items.map(item => {
                  const isActive = pathname === item.path
                  return (
                    <button
                      key={item.path}
                      onClick={() => navigate(item.path)}
                      className="flex flex-col items-center gap-2 px-2 py-3 rounded-xl transition-all active:scale-95"
                      style={isActive
                        ? { background: 'rgba(200,32,47,0.13)', color: '#c8202f' }
                        : { color: 'rgb(var(--color-muted))' }
                      }
                    >
                      <item.Icon
                        size={22}
                        weight={isActive ? 'fill' : 'regular'}
                        color={isActive ? '#c8202f' : 'rgb(var(--color-muted))'}
                      />
                      <span className="text-[11px] leading-tight text-center font-medium">
                        {item.label}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </>
        )
      })()}

      {/* ── Mobile bottom nav ────────────────────────────────────── */}
      <nav className="aka-stripe md:hidden fixed bottom-0 left-0 right-0 z-50 bg-surface border-t border-border">
        <div className="flex items-stretch h-16">
          {groups.map(group => {
            const isActive = activeGroup.id === group.id
            const isOpen   = mobileMenu === group.id
            return (
              <button
                key={group.id}
                onClick={() => {
                  if (group.items.length === 1) {
                    navigate(group.items[0].path)
                  } else {
                    setMobileMenu(isOpen ? null : group.id)
                  }
                }}
                className="flex-1 flex flex-col items-center justify-center gap-1 transition-all active:opacity-60 relative"
              >
                {(isActive || isOpen) && (
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-primary rounded-full" />
                )}
                <group.Icon
                  size={22}
                  weight={isActive ? 'fill' : 'regular'}
                  color={isActive || isOpen ? '#c8202f' : 'rgb(var(--color-muted))'}
                />
                <span
                  className="text-[10px] leading-none font-medium"
                  style={{ color: isActive || isOpen ? '#c8202f' : 'rgb(var(--color-muted))' }}
                >
                  {group.short ?? group.label}
                </span>
              </button>
            )
          })}

          <button
            onClick={toggle}
            className="flex-1 flex flex-col items-center justify-center gap-1 text-muted transition-all active:opacity-60"
          >
            {dark ? <Sun size={22} weight="fill" /> : <Moon size={22} weight="fill" />}
            <span className="text-[10px] leading-none font-medium">Tema</span>
          </button>
        </div>
      </nav>
    </>
  )
}
