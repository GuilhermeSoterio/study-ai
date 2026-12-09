import type { TNode } from './types'

// Árvore de Habilidades — SEEDF (Professor de Educação Básica — Atividades/Pedagogia).
// Fonte: previsão 2026 do edital (Termo de Referência), organizada em 3 blocos:
//   BAS = Conhecimentos Básicos (30 itens)        — comum a todos os cargos
//   COM = Conhecimentos Complementares (40 itens) — legislação e temas pedagógicos
//   ESP = Conhecimentos Específicos (50 itens)    — Atividades (Ed. Infantil e Anos Iniciais)
//
// Mesmas regras da árvore SEFAZ: cada disciplina vira uma raiz; os códigos ficam em
// sequência (um destrava o próximo) e os tópicos viram sub-matérias de cada código.

const slug = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

function leaf(disc: string, mat: string): TNode {
  return { id: `se-${slug(disc)}-${slug(mat)}`, label: mat, disc, mat }
}

function code(disc: string, cod: string, mat: string, subs: string[], label?: string): TNode {
  return {
    id: `se-${slug(cod)}`,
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
  return { id: `se-${id}`, label, disc, icon, children: chain(codes) }
}

// ══ 1. CONHECIMENTOS BÁSICOS (30 itens) ══════════════════════════════════════

const LP = 'Língua Portuguesa'
const PORTUGUES = root('portugues', LP, '📝', [
  code(LP, 'BAS-01', 'Compreensão e Interpretação de Textos', [
    'Tipologia e Gêneros Textuais', 'Coesão e Coerência',
  ], 'Interpretação de Textos'),
  code(LP, 'BAS-02', 'Ortografia e Morfossintaxe', [
    'Ortografia Oficial', 'Classes de Palavras', 'Coordenação e Subordinação',
  ]),
  code(LP, 'BAS-03', 'Concordância, Regência e Crase', [
    'Concordância Verbal e Nominal', 'Regência Verbal e Nominal', 'Crase',
  ]),
  code(LP, 'BAS-04', 'Pontuação e Reescrita de Frases', [
    'Pontuação', 'Reescrita de Frases',
  ]),
])

const TE = 'Tecnologia na Educação'
const TECNOLOGIA = root('tecnologia', TE, '💻', [
  code(TE, 'BAS-05', 'Windows e Suítes de Escritório', [
    'Sistema Operacional Windows', 'Editores de Texto e Planilhas',
  ]),
  code(TE, 'BAS-06', 'Ferramentas Google Educacionais', [
    'Google Sala de Aula', 'Google Documentos', 'Google Planilhas',
  ]),
  code(TE, 'BAS-07', 'Internet e Segurança da Informação', [
    'Conceitos de Internet', 'Vírus e Pragas Virtuais', 'Backup',
  ]),
], 'Tecnologia na Educação e Informática')

const DA = 'Direito Administrativo'
const ADMINISTRATIVO = root('dir-adm', DA, '📋', [
  code(DA, 'BAS-08', 'Estado, Governo e Administração Pública', [
    'Princípios da Administração', 'Poderes Administrativos', 'Organização Administrativa',
  ]),
  code(DA, 'BAS-09', 'Controle e Responsabilidade do Estado', [
    'Controle da Administração', 'Responsabilidade Civil do Estado',
  ]),
], 'Noções de Direito Administrativo')

const DF = 'Conhecimentos do DF'
const DISTRITO_FEDERAL = root('df', DF, '🏙️', [
  code(DF, 'BAS-10', 'Realidade do DF e RIDE', [
    'História do DF', 'Geografia do DF', 'Realidade Social, Étnica e Econômica do DF', 'RIDE',
  ], 'Realidade do DF e RIDE'),
  code(DF, 'BAS-11', 'Temas do Termo de Referência', [
    'Noções de Primeiros Socorros', 'Lei Maria da Penha',
    'Plano Distrital de Política para as Mulheres',
  ], 'Primeiros Socorros e Políticas para Mulheres'),
], 'Conhecimentos do DF e Temas Transversais')

// ══ 2. CONHECIMENTOS COMPLEMENTARES (40 itens) ═══════════════════════════════

const LD = 'Legislação do DF'
const LEGISLACAO_DF = root('leg-df', LD, '🏛️', [
  code(LD, 'COM-01', 'Lei Orgânica do DF (LODF)', [
    'LODF: Administração Pública', 'LODF: Educação',
  ]),
  code(LD, 'COM-02', 'LC 840/2011', [
    'Provimento e Vacância', 'Direitos e Vantagens', 'Regime Disciplinar',
  ], 'LC 840/2011 (Regime Jurídico do DF)'),
  code(LD, 'COM-03', 'Plano Distrital e Gestão Democrática', [
    'Plano Distrital de Educação (PDE)', 'Lei de Gestão Democrática',
  ]),
])

const LN = 'Legislação Educacional'
const LEGISLACAO_NAC = root('leg-nac', LN, '⚖️', [
  code(LN, 'COM-04', 'Constituição Federal: Educação', [
    'Direito à Educação (arts. 205 a 214)',
  ], 'CF/88: Educação'),
  code(LN, 'COM-05', 'LDB (Lei 9.394/96)', [
    'Princípios e Fins da Educação', 'Níveis e Modalidades de Ensino', 'Profissionais da Educação',
  ]),
  code(LN, 'COM-06', 'ECA (Lei 8.069/90)', [
    'Direito à Educação no ECA', 'Conselho Tutelar e Medidas de Proteção',
  ]),
  code(LN, 'COM-07', 'PNE, BNCC e DCNs', [
    'Plano Nacional de Educação (PNE)', 'BNCC', 'Diretrizes Curriculares Nacionais Gerais',
  ]),
], 'Legislação Educacional Nacional')

const TP = 'Temas Pedagógicos'
const PEDAGOGICOS = root('pedagogicos', TP, '🍎', [
  code(TP, 'COM-08', 'Tendências Pedagógicas e Didática', [
    'Tendências Liberais', 'Tendências Progressistas', 'Didática',
  ]),
  code(TP, 'COM-09', 'Planejamento e Projeto Político-Pedagógico', [
    'Planejamento Escolar', 'Planejamento Participativo', 'Projeto Político-Pedagógico (PPP)',
  ], 'Planejamento e PPP'),
  code(TP, 'COM-10', 'Currículo', [
    'Interdisciplinaridade', 'Transdisciplinaridade',
  ], 'Currículo e Interdisciplinaridade'),
  code(TP, 'COM-11', 'Avaliação Escolar', [
    'Avaliação da Aprendizagem', 'Avaliação Institucional', 'Avaliação em Larga Escala',
  ]),
  code(TP, 'COM-12', 'Inclusão, Direitos Humanos e Diversidade', [
    'Educação Inclusiva', 'Direitos Humanos', 'Diversidade', 'Educação Ambiental',
  ]),
], 'Temas Educacionais e Pedagógicos')

// ══ 3. CONHECIMENTOS ESPECÍFICOS — ATIVIDADES (50 itens) ═════════════════════

const FT = 'Fundamentos da Educação'
const FUNDAMENTOS = root('fundamentos', FT, '🧠', [
  code(FT, 'ESP-01', 'Educação e Sociedade', [
    'Relação Educação-Sociedade', 'Concepções Pedagógicas',
  ]),
  code(FT, 'ESP-02', 'Psicologia da Aprendizagem', [
    'Piaget', 'Vygotsky', 'Wallon', 'Gardner (Inteligências Múltiplas)',
  ], 'Psicologia do Desenvolvimento'),
], 'Fundamentos e Psicologia da Aprendizagem')

const CM = 'Currículo em Movimento'
const CURRICULO = root('curriculo', CM, '📘', [
  code(CM, 'ESP-03', 'Pressupostos Teóricos', [
    'Pedagogia Histórico-Crítica', 'Psicologia Histórico-Cultural',
  ]),
  code(CM, 'ESP-04', 'Cadernos da Educação Infantil e Anos Iniciais', [
    'Caderno da Educação Infantil', 'Caderno do Ensino Fundamental — Anos Iniciais',
  ], 'Cadernos Ed. Infantil e Anos Iniciais'),
  code(CM, 'ESP-05', 'Diretrizes de Avaliação Educacional do DF', [
    'Avaliação Formativa', 'Conselho de Classe',
  ], 'Diretrizes de Avaliação do DF'),
], 'Currículo em Movimento (SEEDF)')

const AL = 'Alfabetização e Letramento'
const ALFABETIZACAO = root('alfabetizacao', AL, '🔤', [
  code(AL, 'ESP-06', 'Psicogênese da Língua Escrita', [
    'Hipóteses de Escrita', 'Sistema de Escrita Alfabética',
  ]),
  code(AL, 'ESP-07', 'Consciência Fonológica', [
    'Consciência Silábica', 'Consciência Fonêmica',
  ]),
  code(AL, 'ESP-08', 'Práticas de Leitura e Escrita', [
    'Letramento', 'Produção de Textos',
  ]),
  code(AL, 'ESP-09', 'Alfabetização Matemática', [
    'Sistema de Numeração Decimal', 'Letramento Matemático',
  ]),
])

const EI = 'Educação Infantil'
const INFANTIL = root('infantil', EI, '🧸', [
  code(EI, 'ESP-10', 'Concepções de Infância', [
    'Cuidar e Educar', 'Criança como Sujeito de Direitos',
  ]),
  code(EI, 'ESP-11', 'Interações e Brincadeiras', [
    'O Brincar', 'Organização de Tempos e Espaços',
  ]),
  code(EI, 'ESP-12', 'Campos de Experiências da BNCC', [
    'Direitos de Aprendizagem', 'Campos de Experiências',
  ]),
], 'Educação Infantil e Infâncias')

const PP = 'Prática Pedagógica'
const PRATICA = root('pratica', PP, '✏️', [
  code(PP, 'ESP-13', 'Organização Didática', [
    'Sequências Didáticas', 'Projetos de Trabalho',
  ]),
  code(PP, 'ESP-14', 'BNCC nos Anos Iniciais', [
    'Linguagens', 'Matemática', 'Ciências da Natureza', 'Ciências Humanas',
  ], 'BNCC: Áreas do Conhecimento'),
], 'Prática Pedagógica (Anos Iniciais)')

const EE = 'Educação Especial'
const ESPECIAL = root('especial', EE, '♿', [
  code(EE, 'ESP-15', 'Atendimento Educacional Especializado (AEE)', [
    'Sala de Recursos', 'Público-Alvo da Educação Especial',
  ], 'AEE'),
  code(EE, 'ESP-16', 'Currículo em Movimento da Educação Especial', [
    'Adequação Curricular', 'Necessidades Educacionais Específicas',
  ], 'Currículo da Educação Especial'),
], 'Educação Especial Inclusiva')

export const SKILL_FOREST_SEEDF: TNode[] = [
  // Básicos
  PORTUGUES, TECNOLOGIA, ADMINISTRATIVO, DISTRITO_FEDERAL,
  // Complementares
  LEGISLACAO_DF, LEGISLACAO_NAC, PEDAGOGICOS,
  // Específicos
  FUNDAMENTOS, CURRICULO, ALFABETIZACAO, INFANTIL, PRATICA, ESPECIAL,
]

// Mapa disciplina -> matérias, mesclado ao `disc` do store (seletores de Registrar).
export const SEEDF_DISC: Record<string, string[]> = (() => {
  const map: Record<string, string[]> = {}
  const walk = (n: TNode) => {
    if (n.disc && n.mat) {
      if (!map[n.disc]) map[n.disc] = []
      if (!map[n.disc].includes(n.mat)) map[n.disc].push(n.mat)
    }
    n.children?.forEach(walk)
  }
  SKILL_FOREST_SEEDF.forEach(walk)
  return map
})()
