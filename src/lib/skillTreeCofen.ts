import type { TNode } from './types'

// Árvore de Habilidades — Cofen (Arquivista).
// Fonte: conteúdo programático colado pelo usuário (7 disciplinas). O edital não
// traz códigos, então cada disciplina ganhou uma sigla (POR, RLM, INF, LEG, DCO,
// DAD, ARQ) e os itens foram numerados na ordem do edital.
//
// Mesmas regras das árvores SEFAZ/SEEDF: cada disciplina vira uma raiz; os códigos
// ficam em sequência (um destrava o próximo) e os tópicos entre parênteses viram
// sub-matérias de cada código.

const slug = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

function leaf(disc: string, mat: string): TNode {
  return { id: `cf-${slug(disc)}-${slug(mat)}`, label: mat, disc, mat }
}

function code(disc: string, cod: string, mat: string, subs: string[], label?: string): TNode {
  return {
    id: `cf-${slug(cod)}`,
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
  return { id: `cf-${id}`, label, disc, icon, children: chain(codes) }
}

// ══ CONHECIMENTOS BÁSICOS ════════════════════════════════════════════════════

const LP = 'Língua Portuguesa'
const PORTUGUES = root('portugues', LP, '📝', [
  code(LP, 'POR-01', 'Compreensão e Interpretação de Textos', [
    'Gêneros Variados',
  ], 'Interpretação de Textos'),
  code(LP, 'POR-02', 'Tipologia e Gêneros Textuais', []),
  code(LP, 'POR-03', 'Ortografia e Acentuação Gráfica', [
    'Ortografia Oficial', 'Acentuação Gráfica',
  ]),
  code(LP, 'POR-04', 'Coesão e Coerência', []),
  code(LP, 'POR-05', 'Classes de Palavras', [
    'Tempos e Modos Verbais',
  ]),
  code(LP, 'POR-06', 'Sintaxe da Oração e do Período', [
    'Coordenação', 'Subordinação',
  ]),
  code(LP, 'POR-07', 'Concordância Verbal e Nominal', []),
  code(LP, 'POR-08', 'Regência e Crase', [
    'Regência Verbal e Nominal', 'Crase',
  ]),
  code(LP, 'POR-09', 'Pontuação', []),
  code(LP, 'POR-10', 'Significação das Palavras', [
    'Denotação e Conotação', 'Figuras de Linguagem',
  ]),
  code(LP, 'POR-11', 'Reescrita de Frases e Parágrafos', [
    'Correspondência Oficial',
  ], 'Reescrita e Correspondência Oficial'),
])

const RL = 'Raciocínio Lógico e Matemática'
const RACIOCINIO = root('raciocinio', RL, '🧩', [
  code(RL, 'RLM-01', 'Estruturas Lógicas e Argumentação', [
    'Analogias', 'Inferências', 'Deduções e Conclusões',
  ]),
  code(RL, 'RLM-02', 'Lógica Proposicional', [
    'Proposições Simples e Compostas', 'Tabelas-Verdade', 'Equivalências e Leis de De Morgan',
  ]),
  code(RL, 'RLM-03', 'Diagramas Lógicos e Lógica de Primeira Ordem', [
    'Diagramas Lógicos', 'Lógica de Primeira Ordem',
  ]),
  code(RL, 'RLM-04', 'Contagem e Probabilidade', [
    'Princípios de Contagem', 'Probabilidade',
  ]),
  code(RL, 'RLM-05', 'Operações com Conjuntos', []),
  code(RL, 'RLM-06', 'Problemas Aritméticos, Geométricos e Matriciais', [
    'Problemas Aritméticos', 'Problemas Geométricos', 'Problemas Matriciais',
  ]),
  code(RL, 'RLM-07', 'Orientação Espacial/Temporal e Sequências', [
    'Orientação no Espaço e no Tempo', 'Sequências Numéricas e Verbais',
  ]),
])

const NI = 'Noções de Informática'
const INFORMATICA = root('informatica', NI, '💻', [
  code(NI, 'INF-01', 'Internet e Intranet', []),
  code(NI, 'INF-02', 'Navegação, Correio Eletrônico e Busca', [
    'Navegadores', 'Correio Eletrônico', 'Grupos de Discussão', 'Busca e Pesquisa',
  ]),
  code(NI, 'INF-03', 'Windows e Organização de Arquivos', [
    'Sistema Operacional Windows', 'Arquivos e Pastas',
  ]),
  code(NI, 'INF-04', 'Microsoft Office e LibreOffice', [
    'Editores de Texto', 'Planilhas', 'Apresentações',
  ]),
  code(NI, 'INF-05', 'Redes e Armazenamento em Nuvem', [
    'Redes de Computadores', 'Armazenamento em Nuvem',
  ]),
  code(NI, 'INF-06', 'Segurança da Informação', [
    'Backup', 'Vírus, Worms e Pragas Virtuais', 'Antivírus, Firewall e Anti-spyware',
  ]),
])

const LE = 'Legislação Específica'
const LEGISLACAO = root('legislacao', LE, '⚕️', [
  code(LE, 'LEG-01', 'Constituição Federal e Saúde', [
    'Administração Pública na CF', 'Saúde na CF',
  ], 'CF/88 (Administração Pública e Saúde)'),
  code(LE, 'LEG-02', 'Lei 5.905/1973 (Cofen e Corens)', []),
  code(LE, 'LEG-03', 'Exercício da Enfermagem', [
    'Lei 7.498/1986', 'Decreto 94.406/1987',
  ], 'Lei 7.498/1986 e Decreto 94.406/1987'),
  code(LE, 'LEG-04', 'Lei 14.133/2021 (Licitações e Contratos)', []),
  code(LE, 'LEG-05', 'LGPD (Lei 13.709/2018)', []),
  code(LE, 'LEG-06', 'Regimento Interno do Cofen', [
    'Normas e Resoluções do Sistema Cofen/Corens',
  ]),
])

const DC = 'Direito Constitucional'
const CONSTITUCIONAL = root('dir-const', DC, '⚖️', [
  code(DC, 'DCO-01', 'Princípios Fundamentais', []),
  code(DC, 'DCO-02', 'Direitos e Garantias Fundamentais', []),
  code(DC, 'DCO-03', 'Organização do Estado e da Administração Pública', [
    'Organização do Estado', 'Administração Pública',
  ]),
  code(DC, 'DCO-04', 'Organização dos Poderes', []),
  code(DC, 'DCO-05', 'Controle da Administração Pública', []),
  code(DC, 'DCO-06', 'Ordem Social e Seguridade Social', [
    'Ordem Social: Disposições Gerais', 'Seguridade Social (Saúde)',
  ]),
], 'Noções de Direito Constitucional')

const DA = 'Direito Administrativo'
const ADMINISTRATIVO = root('dir-adm', DA, '📋', [
  code(DA, 'DAD-01', 'Princípios da Administração Pública', []),
  code(DA, 'DAD-02', 'Organização Administrativa', [
    'Administração Direta e Indireta', 'Autarquias', 'Conselhos de Fiscalização Profissional',
  ]),
  code(DA, 'DAD-03', 'Atos Administrativos', [
    'Conceito e Requisitos', 'Atributos', 'Classificação e Espécies', 'Invalidação',
  ]),
  code(DA, 'DAD-04', 'Poderes Administrativos', [
    'Poder Hierárquico', 'Poder Disciplinar', 'Poder Regulamentar', 'Poder de Polícia',
  ]),
  code(DA, 'DAD-05', 'Agentes Públicos', [
    'Empregado Público (CLT)',
  ]),
  code(DA, 'DAD-06', 'Processo Administrativo', [
    'Processo Administrativo Disciplinar',
  ]),
  code(DA, 'DAD-07', 'Responsabilidade Civil e Improbidade', [
    'Responsabilidade Civil do Estado', 'Improbidade Administrativa',
  ]),
], 'Noções de Direito Administrativo')

// ══ CONHECIMENTOS ESPECÍFICOS ════════════════════════════════════════════════

const AQ = 'Arquivologia'
const ARQUIVOLOGIA = root('arquivologia', AQ, '🗄️', [
  code(AQ, 'ARQ-01', 'Fundamentos Arquivísticos', [
    'Teorias e Princípios Arquivísticos', 'Terminologia Arquivística',
  ]),
  code(AQ, 'ARQ-02', 'Diagnóstico Arquivístico', [
    'Realidade Arquivística Brasileira',
  ]),
  code(AQ, 'ARQ-03', 'Sistemas e Redes de Arquivo', []),
  code(AQ, 'ARQ-04', 'Legislação Arquivística', [
    'Lei 8.159/1991', 'Decretos e Resoluções do CONARQ',
  ], 'Políticas Públicas e Legislação Arquivística'),
  code(AQ, 'ARQ-05', 'Gestão de Documentos', [
    'Produção e Tramitação', 'Uso', 'Avaliação e Destinação',
  ]),
  code(AQ, 'ARQ-06', 'Protocolo', [
    'Recebimento e Registro', 'Distribuição e Tramitação', 'Expedição',
  ]),
  code(AQ, 'ARQ-07', 'Funções Arquivísticas', [
    'Aquisição', 'Classificação', 'Avaliação e Tabela de Temporalidade',
    'Descrição', 'Difusão',
  ]),
  code(AQ, 'ARQ-08', 'Normas de Descrição Arquivística', [
    'NOBRADE', 'ISAD(G)', 'ISAAR(CPF)', 'ISDIAH', 'ISDF',
  ]),
  code(AQ, 'ARQ-09', 'Preservação de Documentos Físicos', [
    'Conservação e Restauração', 'Microfilmagem',
  ]),
  code(AQ, 'ARQ-10', 'Documentos Digitais', [
    'e-ARQ Brasil', 'SIGAD',
  ], 'Gestão de Documentos Digitais'),
  code(AQ, 'ARQ-11', 'Preservação Digital', [
    'Curadoria Digital', 'RDC-Arq', 'Modelo Hipátia',
  ]),
  code(AQ, 'ARQ-12', 'Acesso à Informação', [
    'Transparência Pública', 'Lei de Acesso à Informação (Lei 12.527/2011)',
    'Políticas de Acesso aos Documentos',
  ]),
  code(AQ, 'ARQ-13', 'Estudos de Usuários e Dados de Pesquisa', [
    'Estudos de Usuários', 'Dados de Pesquisa',
  ]),
  code(AQ, 'ARQ-14', 'Ética do Arquivista', [
    'Princípios Éticos do Arquivista', 'Ética na Administração Pública',
  ]),
], 'Arquivologia e Ética (Específicos)')

export const SKILL_FOREST_COFEN: TNode[] = [
  // Básicos
  PORTUGUES, RACIOCINIO, INFORMATICA, LEGISLACAO, CONSTITUCIONAL, ADMINISTRATIVO,
  // Específicos
  ARQUIVOLOGIA,
]

// Mapa disciplina -> matérias, mesclado ao `disc` do store (seletores de Registrar).
export const COFEN_DISC: Record<string, string[]> = (() => {
  const map: Record<string, string[]> = {}
  const walk = (n: TNode) => {
    if (n.disc && n.mat) {
      if (!map[n.disc]) map[n.disc] = []
      if (!map[n.disc].includes(n.mat)) map[n.disc].push(n.mat)
    }
    n.children?.forEach(walk)
  }
  SKILL_FOREST_COFEN.forEach(walk)
  return map
})()
