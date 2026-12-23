import type { TNode } from './types'

// Árvore de Habilidades — Apoio Administrativo (GDF).
// Fonte: conteúdo programático colado pelo usuário (8 disciplinas, 2026-12-23). O
// edital não traz códigos, então cada disciplina ganhou uma sigla (ORG, DIR, RED,
// MAT, ARQ, ORC, LIC, INF) e os itens foram numerados na ordem em que vieram.
//
// Mesmas regras das árvores SEFAZ/SEEDF/Cofen/CONFEF: cada disciplina vira uma
// raiz; os códigos ficam em sequência (um destrava o próximo) e os tópicos entre
// parênteses viram sub-matérias. Leis e decretos ficam no nome da matéria.

const slug = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

function leaf(disc: string, mat: string): TNode {
  return { id: `apa-${slug(disc)}-${slug(mat)}`, label: mat, disc, mat }
}

function code(disc: string, cod: string, mat: string, subs: string[], label?: string): TNode {
  return {
    id: `apa-${slug(cod)}`,
    label: `${cod} ${label ?? mat}`,
    disc, mat,
    children: subs.map(s => leaf(disc, s)),
  }
}

function chain(nodes: TNode[]): TNode[] {
  for (let i = nodes.length - 2; i >= 0; i--) {
    nodes[i].children = [...(nodes[i].children ?? []), nodes[i + 1]]
  }
  return nodes.length ? [nodes[0]] : []
}

function root(id: string, disc: string, icon: string, codes: TNode[], label = disc): TNode {
  return { id: `apa-${id}`, label, disc, icon, children: chain(codes) }
}

const OT = 'Organização do Trabalho e Melhoria de Processos'
const ORGANIZACAO = root('organizacao', OT, '🗂️', [
  code(OT, 'ORG-01', 'Rotinas Administrativas', [
    'Prioridades', 'Distribuição de Atividades', 'Prazos',
  ]),
  code(OT, 'ORG-02', 'Planejamento', [
    'Objetivos', 'Metas', 'Planos de Ação', 'Acompanhamento de Resultados',
  ]),
  code(OT, 'ORG-03', 'Gestão de Processos', [
    'Mapeamento de Processos', 'Melhoria de Processos', 'Fluxogramas',
    'Padronização', 'Simplificação', 'Ciclo PDCA', '5W2H',
  ]),
  code(OT, 'ORG-04', 'Dados e Indicadores', [
    'Tabelas', 'Indicadores', 'Relatórios Gerenciais',
  ]),
  code(OT, 'ORG-05', 'Controles Internos', [
    'Conferência', 'Rastreabilidade', 'Prevenção de Falhas',
  ]),
])

const DA = 'Direito Administrativo e Processo Administrativo'
const DIREITO = root('direito', DA, '⚖️', [
  code(DA, 'DIR-01', 'Processo Administrativo no DF', [
    'Lei 9.784/1999', 'Lei Distrital 2.834/2001',
  ]),
  code(DA, 'DIR-02', 'Instrução Processual', [
    'Conferência Documental', 'Pendências', 'Manifestações',
  ]),
  code(DA, 'DIR-03', 'Improbidade Administrativa (Lei 8.429/1992)', []),
])

const RO = 'Redação Oficial e Atendimento ao Público'
const REDACAO = root('redacao', RO, '✍️', [
  code(RO, 'RED-01', 'Comunicação Oficial do GDF (Decreto Distrital 44.610/2023)', []),
  code(RO, 'RED-02', 'Redação e Atributos', [
    'Clareza', 'Objetividade', 'Concisão', 'Impessoalidade', 'Padronização',
  ]),
  code(RO, 'RED-03', 'Documentos e E-mail Corporativo', [
    'Ofícios', 'Memorandos', 'Despachos', 'Atas', 'Relatórios',
    'Informações Técnicas', 'Minutas',
  ]),
  code(RO, 'RED-04', 'Atendimento à Comunidade Escolar', [
    'Acessibilidade', 'Orientação', 'Encaminhamento', 'Diversidade', 'Trabalho em Equipe',
  ]),
])

const AM = 'Administração de Materiais e Patrimônio'
const MATERIAIS = root('materiais', AM, '📦', [
  code(AM, 'MAT-01', 'Gestão de Estoques', [
    'Classificação de Materiais', 'Previsão', 'Controle de Estoque', 'Recebimento',
    'Conferência', 'Armazenagem', 'Distribuição',
  ]),
  code(AM, 'MAT-02', 'Gestão Patrimonial', [
    'Tombamento', 'Movimentação', 'Inventário', 'Termos de Responsabilidade',
    'Conservação', 'Baixa',
  ]),
])

const AG = 'Arquivologia, Gestão Documental e Transparência'
const ARQUIVOLOGIA = root('arquivologia', AG, '🗄️', [
  code(AG, 'ARQ-01', 'Fundamentos de Arquivologia', [
    'Ciclo de Vida dos Documentos', 'Classificação de Documentos', 'Arquivamento',
  ]),
  code(AG, 'ARQ-02', 'Protocolo', [
    'Recebimento', 'Registro', 'Distribuição', 'Tramitação', 'Expedição',
  ]),
  code(AG, 'ARQ-03', 'Avaliação e Destinação Documental (Lei Distrital 2.545/2000)', []),
  code(AG, 'ARQ-04', 'Conservação e Digitalização (Decreto 10.278/2020)', [
    'Conservação de Documentos', 'Digitalização',
  ]),
  code(AG, 'ARQ-05', 'SEI-GDF', [
    'Criação de Processos', 'Tramitação no SEI', 'Produção de Documentos',
    'Assinatura Eletrônica', 'Pesquisa no SEI', 'Níveis de Acesso',
  ]),
  code(AG, 'ARQ-06', 'Acesso à Informação (Lei Distrital 4.990/2012, Cap. I a V)', []),
  code(AG, 'ARQ-07', 'LGPD (Lei 13.709/2018, Cap. I, II, IV e VII)', []),
], 'Arquivologia e Transparência')

const AO = 'Administração Orçamentária e Financeira'
const ORCAMENTO = root('orcamento', AO, '💰', [
  code(AO, 'ORC-01', 'Instrumentos Orçamentários', [
    'PPA', 'LDO', 'LOA',
  ]),
  code(AO, 'ORC-02', 'Receitas e Despesas Públicas (Lei 4.320/1964)', [
    'Receitas Públicas', 'Despesas Públicas', 'Empenho', 'Liquidação', 'Pagamento',
    'Suprimento de Fundos',
  ]),
  code(AO, 'ORC-03', 'Execução e Prestação de Contas', [
    'Acompanhamento da Execução', 'Conferência de Comprovantes', 'Organização Documental',
  ]),
])

const LC = 'Licitações e Contratos Públicos'
const LICITACOES = root('licitacoes', LC, '📑', [
  code(LC, 'LIC-01', 'Contratações Públicas', [
    'Lei 14.133/2021', 'Decreto Distrital 44.330/2023',
  ]),
  code(LC, 'LIC-02', 'Planejamento e Precificação', [
    'Licitação', 'Contratação Direta', 'Especificações', 'Pesquisa de Preços',
    'Planilhas Comparativas',
  ]),
  code(LC, 'LIC-03', 'Fiscalização Contratual', [
    'Atribuições do Fiscal', 'Prazos Contratuais', 'Ocorrências', 'Recebimento do Objeto',
  ]),
])

const IA = 'Informática Aplicada'
const INFORMATICA = root('informatica', IA, '💻', [
  code(IA, 'INF-01', 'Sistema Operacional', [
    'Windows 11', 'Organização de Arquivos e Pastas',
  ]),
  code(IA, 'INF-02', 'Suítes de Escritório', [
    'Microsoft 365', 'Google Workspace', 'Editores de Texto', 'Planilhas',
    'Fórmulas Básicas', 'Filtros e Tabelas', 'Gráficos', 'Apresentações',
  ]),
  code(IA, 'INF-03', 'Rede e Nuvem', [
    'Navegadores', 'E-mail', 'Busca na Internet', 'OneDrive', 'Google Drive',
  ]),
  code(IA, 'INF-04', 'Segurança da Informação', [
    'Golpes', 'Malwares', 'Senhas e 2FA', 'Backup',
  ]),
  code(IA, 'INF-05', 'IA Generativa', [
    'Conceitos e Aplicações', 'Prompts', 'Limitações e Verificação', 'Revisão Humana',
    'Privacidade e Direitos Autorais',
  ]),
])

export const SKILL_FOREST_APOIO: TNode[] = [
  ORGANIZACAO, DIREITO, REDACAO, MATERIAIS, ARQUIVOLOGIA, ORCAMENTO, LICITACOES, INFORMATICA,
]

// Mapa disciplina -> matérias, mesclado ao `disc` do store (seletores de Registrar).
export const APOIO_DISC: Record<string, string[]> = (() => {
  const map: Record<string, string[]> = {}
  const walk = (n: TNode) => {
    if (n.disc && n.mat) {
      if (!map[n.disc]) map[n.disc] = []
      if (!map[n.disc].includes(n.mat)) map[n.disc].push(n.mat)
    }
    n.children?.forEach(walk)
  }
  SKILL_FOREST_APOIO.forEach(walk)
  return map
})()
