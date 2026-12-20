import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { supabase, RECOVERY_KEY } from '@/lib/supabase'
import { toast } from '@/store/toastStore'
import { useStore } from '@/store'
import { setBackendToken } from '@/lib/backendApi'
import { useTrackLastSeen } from '@/lib/admin'
import { Header }          from '@/components/layout/Header'
import { Login }           from '@/components/layout/Login'
import { NovaSenha }       from '@/components/layout/NovaSenha'
import { RankingSidebar }  from '@/components/layout/RankingSidebar'
import { ErrorBoundary }   from '@/components/ui/ErrorBoundary'
import { Toasts }          from '@/components/ui/Toast'
import { LoadingScreen }   from '@/components/ui/LoadingScreen'
import { DailyRecapModal } from '@/components/dashboard/DailyRecapModal'
import { AkatsukiBackdrop } from '@/components/ui/AkatsukiBackdrop'
import { GroupOnboarding, InviteConfirm } from '@/components/grupo/GroupGate'
import { useMyGroup } from '@/lib/grupos'

export default function App() {
  const userId  = useStore(s => s.userId)
  const loading = useStore(s => s.loading)
  const loadAll = useStore(s => s.loadAll)
  useTrackLastSeen(userId)   // último acesso, visto pelo administrador
  // Grupo de estudo: sem grupo, a pessoa cria um ou entra com código antes do app
  const { group, unavailable } = useMyGroup(userId)
  // Veio pelo link de "esqueci minha senha": pede a senha nova antes do app
  const [recovering, setRecovering] = useState(() => sessionStorage.getItem(RECOVERY_KEY) === '1')

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setBackendToken(session?.access_token ?? null)
      if (event === 'PASSWORD_RECOVERY') {
        sessionStorage.setItem(RECOVERY_KEY, '1')
        setRecovering(true)
      }
      if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') loadAll()
      // Sessão encerrada por fora (logout em outra aba, login expirado): volta ao
      // login em vez de seguir com a tela aberta e as chamadas falhando.
      if (event === 'SIGNED_OUT') {
        useStore.setState({ userId: null, userEmail: null, sessions: [], loaded: false, character: null })
      }
    })
    return () => subscription.unsubscribe()
  }, [loadAll])

  if (loading) return <LoadingScreen />

  if (!userId) return <Login />

  if (recovering) {
    return <NovaSenha onDone={() => {
      sessionStorage.removeItem(RECOVERY_KEY)
      setRecovering(false)
      toast.success('Senha alterada!')
    }} />
  }

  if (group === undefined) return <LoadingScreen />
  // unavailable = SQL de grupos ainda não rodado: segue o app como antes
  if (group === null && !unavailable) return <GroupOnboarding />

  return (
    <div className="flex min-h-screen bg-bg">
      <AkatsukiBackdrop />
      <Header />
      <div className="relative z-10 flex-1 min-w-0 flex md:gap-5 items-start px-3 py-4 pb-20 md:px-8 md:py-6 md:pb-6">
        <main className="flex-1 min-w-0 w-full">
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </main>
        <aside className="hidden xl:block w-[200px] shrink-0 sticky top-6 max-h-[calc(100vh-48px)] overflow-y-auto pb-6">
          <RankingSidebar />
        </aside>
      </div>
      <Toasts />
      <DailyRecapModal />
      {group && <InviteConfirm group={group} />}
    </div>
  )
}
