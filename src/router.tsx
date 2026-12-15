import { createHashRouter, Navigate } from 'react-router-dom'
import App from '@/App'
import { LoadingScreen } from '@/components/ui/LoadingScreen'
import { Dashboard }  from '@/components/dashboard/Dashboard'
import { Bancas }     from '@/components/dashboard/Bancas'
import { RankCards }  from '@/components/rankcards/RankCards'
import { Historico }  from '@/components/historico/Historico'
import { Materias }   from '@/components/materias/Materias'
import { PersonagemV2 } from '@/components/personagem/PersonagemV2'
import { Caderno }      from '@/components/notas/Caderno'
import { Patentes }     from '@/components/patentes/Patentes'
import { Leaderboard }  from '@/components/ranking/Leaderboard'
import { PerfilUsuario } from '@/components/ranking/PerfilUsuario'
import { Conceitos }   from '@/components/estudo/Conceitos'
import { QuestionDecks } from '@/components/questions/QuestionDecks'
import { Conquistas }    from '@/components/conquistas/Conquistas'
import { Admin }         from '@/components/admin/Admin'
import { Configuracao }   from '@/components/config/Configuracao'
import { Grupo }          from '@/components/grupo/Grupo'

export const router = createHashRouter([
  {
    path: '/',
    element: <App />,
    children: [
      { index: true,        element: <Navigate to="/dashboard" replace /> },
      { path: 'dashboard',  element: <Dashboard /> },
      { path: 'bancas',     element: <Bancas /> },
      { path: 'historico',  element: <Historico /> },
      { path: 'rankcards',  element: <RankCards /> },
      { path: 'materias',   element: <Materias /> },
      { path: 'personagem', element: <PersonagemV2 /> },
      { path: 'conceitos',     element: <Conceitos /> },
      { path: 'questoes',      element: <QuestionDecks /> },
      { path: 'notas',         element: <Caderno /> },
      { path: 'patentes',         element: <Patentes /> },
      { path: 'conquistas',       element: <Conquistas /> },
      { path: 'grupo',            element: <Grupo /> },
      { path: 'ranking',          element: <Leaderboard /> },
      { path: 'perfil/:userId',   element: <PerfilUsuario /> },
      { path: 'admin',            element: <Admin /> },
      { path: 'configuracao',     element: <Configuracao /> },
      { path: 'loading-preview', element: <LoadingScreen /> },
      { path: '*',          element: <Navigate to="/dashboard" replace /> },
    ],
  },
])
