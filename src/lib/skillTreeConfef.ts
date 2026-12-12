import type { TNode } from './types'

// Árvore de Habilidades — CONFEF (Agente/Assistente Administrativo, nível médio).
// Fonte: conteúdo programático colado pelo usuário (6 disciplinas). O edital não
// traz códigos, então cada disciplina ganhou uma sigla (POR, RLM, INF, ATU, LEG,
// ADM) e os itens foram numerados na ordem do edital.
//
// Mesmas regras das árvores SEFAZ/SEEDF/Cofen: cada disciplina vira uma raiz; os
// códigos ficam em sequência (um destrava o próximo) e os tópicos viram
// sub-matérias de cada código.

const slug = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

function leaf(disc: string, mat: string): TNode {
  return { id: `cff-${slug(disc)}-${slug(mat)}`, label: mat, disc, mat }
}

function code(disc: string, cod: string, mat: string, subs: string[], label?: string): TNode {
  return {
    id: `cff-${slug(cod)}`,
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
  return { id: `cff-${id}`, label, disc, icon, children: chain(codes) }
}

// ══ CONHECIMENTOS BÁSICOS ════════════════════════════════════════════════════

const LP = 'Língua Portuguesa'
const PORTUGUES = root('portugues', LP, '📝', [
  code(LP, 'POR-01', 'Compreensão e Interpretação de Textos', [], 'Interpretação de Textos'),
  code(LP, 'POR-02', 'Tipologia e Gêneros Textuais', []),
  code(LP, 'POR-03', 'Ortografia e Acentuação Gráfica', [
    'Ortografia Oficial', 'Acentuação Gráfica',
  ]),
  code(LP, 'POR-04', 'Classes de Palavras', [
    'Morfologia',
  ], 'Morfologia e Classes de Palavras'),
  code(LP, 'POR-05', 'Sintaxe da Oração e do Período', []),
  code(LP, 'POR-06', 'Concordância Verbal e Nominal', []),
  code(LP, 'POR-07', 'Regência e Crase', [
    'Regência Verbal e Nominal', 'Crase',
  ]),
  code(LP, 'POR-08', 'Pontuação', [
    'Coesão e Coerência',
  ], 'Pontuação, Coesão e Coerência'),
])

const RL = 'Raciocínio Lógico e Matemática'
const RACIOCINIO = root('raciocinio', RL, '🧩', [
  code(RL, 'RLM-01', 'Lógica Proposicional', [
    'Estruturas Lógicas',
  ], 'Estruturas Lógicas e Lógica Proposicional'),
  code(RL, 'RLM-02', 'Argumentação e Diagramas Lógicos', [
    'Argumentação Lógica', 'Diagramas Lógicos',
  ]),
  code(RL, 'RLM-03', 'Contagem e Probabilidade', [
    'Análise Combinatória', 'Probabilidade',
  ]),
  code(RL, 'RLM-04', 'Matemática Básica', [
    'Razão e Proporção', 'Porcentagem',
  ]),
  code(RL, 'RLM-05', 'Regra de Três', [
    'Regra de Três Simples', 'Regra de Três Composta',
  ]),
  code(RL, 'RLM-06', 'Sequências e Resolução de Problemas', [
    'Sequências Numéricas', 'Resolução de Problemas',
  ]),
])

const NI = 'Noções de Informática'
const INFORMATICA = root('informatica', NI, '💻', [
  code(NI, 'INF-01', 'Sistema Operacional Windows', []),
  code(NI, 'INF-02', 'Editores de Texto, Planilhas e Apresentações', [
    'Editores de Texto', 'Planilhas', 'Apresentações',
  ]),
  code(NI, 'INF-03', 'Redes, Internet e Navegadores', [
    'Redes de Computadores', 'Navegadores',
  ]),
  code(NI, 'INF-04', 'Correio Eletrônico e Colaboração', [
    'Correio Eletrônico', 'Ferramentas de Colaboração',
  ]),
  code(NI, 'INF-05', 'Segurança da Informação', [
    'Malware', 'Backup', 'Boas Práticas de Segurança',
  ]),
])

const AT = 'Atualidades'
const ATUALIDADES = root('atualidades', AT, '🌎', [
  code(AT, 'ATU-01', 'Tópicos Contemporâneos no Brasil e no Mundo', [
    'Prova Discursiva',
  ], 'Brasil e Mundo (foco na discursiva)'),
  code(AT, 'ATU-02', 'Política, Economia e Sociedade', [
    'Política', 'Economia', 'Sociedade', 'Meio Ambiente', 'Ciência e Tecnologia',
  ]),
])

const LE = 'Legislação e Ética na Administração Pública'
const LEGISLACAO = root('legislacao', LE, '⚖️', [
  code(LE, 'LEG-01', 'Ética no Setor Público', []),
  code(LE, 'LEG-02', 'Princípios da Administração Pública', [], 'Princípios Constitucionais da Administração'),
  code(LE, 'LEG-03', 'Improbidade Administrativa', []),
  code(LE, 'LEG-04', 'Processo Administrativo', []),
  code(LE, 'LEG-05', 'Transparência e Acesso à Informação', []),
  code(LE, 'LEG-06', 'LGPD (Lei 13.709/2018)', []),
  code(LE, 'LEG-07', 'Lei 9.696/1998 (Sistema CONFEF/CREFs)', []),
  code(LE, 'LEG-08', 'Regimento Interno do CONFEF', [
    'Organização e Competências', 'Resolução CONFEF 448/2022',
  ]),
], 'Legislação e Ética')

// ══ CONHECIMENTOS ESPECÍFICOS ════════════════════════════════════════════════

const RA = 'Rotinas Administrativas'
const ADMINISTRATIVO = root('rotinas', RA, '🗂️', [
  code(RA, 'ADM-01', 'Noções de Administração', []),
  code(RA, 'ADM-02', 'Rotinas Administrativas e Atendimento', [
    'Rotinas Administrativas', 'Atendimento ao Público',
  ]),
  code(RA, 'ADM-03', 'Redação Oficial', [
    'Documentos Oficiais',
  ]),
  code(RA, 'ADM-04', 'Protocolo e Gestão Documental', [
    'Protocolo', 'Arquivologia',
  ]),
  code(RA, 'ADM-05', 'Licitações e Contratos', []),
  code(RA, 'ADM-06', 'Materiais e Patrimônio', [
    'Controle de Materiais', 'Patrimônio', 'Apoio a Processos e Convênios',
  ]),
], 'Conhecimentos Específicos (Assistente Administrativo)')

export const SKILL_FOREST_CONFEF: TNode[] = [
  // Básicos
  PORTUGUES, RACIOCINIO, INFORMATICA, ATUALIDADES, LEGISLACAO,
  // Específicos
  ADMINISTRATIVO,
]

// Mapa disciplina -> matérias, mesclado ao `disc` do store (seletores de Registrar).
export const CONFEF_DISC: Record<string, string[]> = (() => {
  const map: Record<string, string[]> = {}
  const walk = (n: TNode) => {
    if (n.disc && n.mat) {
      if (!map[n.disc]) map[n.disc] = []
      if (!map[n.disc].includes(n.mat)) map[n.disc].push(n.mat)
    }
    n.children?.forEach(walk)
  }
  SKILL_FOREST_CONFEF.forEach(walk)
  return map
})()
