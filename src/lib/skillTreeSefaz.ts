import type { TNode, TTag } from './types'
import { SKILL_FOREST } from './skillTreeData'

// Árvore de Habilidades — SEFAZ DF (Temporada 3). Substitui a do BACEN como foco.
// Fonte: conteúdo do edital organizado pelo usuário em códigos (CON-01, TRI-05…).
//
// Regras de montagem:
// • Disciplina com um único `disc` → os códigos ficam em sequência (um destrava o
//   próximo) e os tópicos entre parênteses viram sub-matérias de cada código.
// • Seção que mistura disciplinas (ex.: Civil/Empresarial/Penal) → raiz sem `disc`
//   (agrega os filhos) e os códigos ficam lado a lado.
// • Nomes de disc/mat reaproveitam os da T1 (SEDES) e do BACEN quando o assunto é o
//   mesmo, para o que já foi estudado continuar contando.
// • `tag` = selo COMUM / EXCLUSIVO / PARCIAL entre SEFAZ e TJDFT.

const COMUM     = (text = 'SEFAZ + TJDFT'): TTag => ({ kind: 'comum', text })
const EXCLUSIVO = (text = 'Só SEFAZ'):      TTag => ({ kind: 'exclusivo', text })
const PARCIAL   = (text: string):           TTag => ({ kind: 'parcial', text })

const slug = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** Sub-matéria (folha). */
function leaf(disc: string, mat: string, tag?: TTag): TNode {
  return { id: `sz-${slug(disc)}-${slug(mat)}`, label: mat, disc, mat, ...(tag ? { tag } : {}) }
}

/** Código do edital: nó com `mat` próprio e as sub-matérias como filhos. */
function code(
  disc: string, cod: string, mat: string, subs: string[],
  opts: { label?: string; tag?: TTag; subTags?: Record<string, TTag> } = {},
): TNode {
  return {
    id: `sz-${slug(cod)}`,
    label: `${cod} ${opts.label ?? mat}`,
    disc, mat,
    ...(opts.tag ? { tag: opts.tag } : {}),
    children: subs.map(s => leaf(disc, s, opts.subTags?.[s])),
  }
}

/** Encadeia os códigos: cada um vira filho (o último) do anterior. */
function chain(nodes: TNode[]): TNode[] {
  for (let i = nodes.length - 2; i >= 0; i--) {
    nodes[i].children = [...(nodes[i].children ?? []), nodes[i + 1]]
  }
  return nodes.length ? [nodes[0]] : []
}

// ── 1. Português — estrutura da Temporada 1 ──────────────────────────────────
const PT_ROOTS = ['fonetica', 'morfologia', 'sintaxe', 'estilistica', 'interpretacao']

function cloneT1(n: TNode): TNode {
  // Redação oficial: o manual do TCDF era do concurso anterior.
  if (n.id === 'manual-tcdf') {
    return { id: 'manual-presidencia', label: 'Manual de Redação da Presidência', disc: n.disc, mat: 'Manual de Redação da Presidência' }
  }
  return { ...n, ...(n.children ? { children: n.children.map(cloneT1) } : {}) }
}

const PORTUGUES: TNode[] = SKILL_FOREST.filter(r => PT_ROOTS.includes(r.id)).map(cloneT1)

// ── 2. Direito Constitucional ────────────────────────────────────────────────
const DC = 'Direito Constitucional'
const CONSTITUCIONAL: TNode = {
  id: 'sz-dir-const', label: DC, disc: DC, icon: '⚖️', tag: COMUM(),
  children: chain([
    code(DC, 'CON-01', 'Teoria da Constituição e Direitos Fundamentais', [
      'Aplicabilidade das Normas Constitucionais', 'Direitos e Garantias',
      'Remédios Constitucionais', 'Direitos Sociais',
    ]),
    code(DC, 'CON-02', 'Organização do Estado e dos Poderes', [
      'Repartição de Competências', 'União, Estados, DF e Municípios',
      'Poder Legislativo', 'Poder Executivo', 'Poder Judiciário',
    ]),
    code(DC, 'CON-03', 'Controle de Constitucionalidade', [
      'Controle Difuso', 'Controle Concentrado (ADI, ADC e ADPF)', 'Súmulas Vinculantes',
    ]),
    code(DC, 'CON-04', 'Finanças Públicas na Constituição', [
      'PPA, LDO e LOA', 'Princípios Orçamentários',
    ], { tag: PARCIAL('TJDFT: só Analista ADM') }),
  ]),
}

// ── 3. Direito Administrativo ────────────────────────────────────────────────
const DA = 'Direito Administrativo'
const ADMINISTRATIVO: TNode = {
  id: 'sz-dir-adm', label: DA, disc: DA, icon: '📋', tag: COMUM(),
  children: chain([
    code(DA, 'ADM-01', 'Regime Jurídico Administrativo', [
      'Princípios da Administração', 'Organização Administrativa',
    ], { label: 'Regime Jurídico e Organização' }),
    code(DA, 'ADM-02', 'Atos e Poderes Administrativos', [
      'Atos Administrativos', 'Anulação, Revogação e Cassação', 'Poderes Administrativos',
    ]),
    code(DA, 'ADM-03', 'Licitações e Contratos', [
      'Modalidades e Critérios de Julgamento', 'Dispensa e Inexigibilidade', 'Execução Contratual',
    ], { label: 'Licitações e Contratos (Lei 14.133/21)' }),
    code(DA, 'ADM-04', 'Agentes Públicos', [
      'Regime Estatutário (Lei 8.112/90)', 'Responsabilidade e Improbidade Administrativa',
      'Responsabilidade Civil do Estado', 'Controle da Administração',
    ], { label: 'Agentes Públicos e Controle' }),
  ]),
}

// ── 4. Direito Civil, Empresarial e Penal ────────────────────────────────────
const CIVIL_EMP_PENAL: TNode = {
  id: 'sz-civil-emp-penal', label: 'Direito Civil, Empresarial e Penal', icon: '🏛️',
  tag: PARCIAL('TJDFT: parcial'),
  children: [
    code('Direito Civil', 'CEP-01', 'Noções de Direito Civil', [
      'LINDB', 'Pessoas Naturais e Jurídicas', 'Bens', 'Fatos e Negócios Jurídicos',
      'Prescrição e Decadência', 'Obrigações', 'Contratos',
    ], { label: 'Direito Civil', tag: COMUM() }),
    code('Direito Penal', 'CEP-02', 'Noções de Direito Penal', [
      'Crimes contra a Administração Pública', 'Crimes contra a Fé Pública',
      'Crimes contra a Ordem Tributária',
    ], {
      label: 'Direito Penal', tag: COMUM('SEFAZ + TJDFT, exceto crimes tributários'),
      subTags: { 'Crimes contra a Ordem Tributária': EXCLUSIVO() },
    }),
    code('Direito Empresarial', 'CEP-03', 'Noções de Direito Empresarial', [
      'Teoria da Empresa e Empresário Individual', 'Sociedades Ltda. e S.A.',
      'Títulos de Crédito', 'Falência e Recuperação Judicial',
    ], { label: 'Direito Empresarial', tag: EXCLUSIVO() }),
  ],
}

// ── 5. Tecnologia da Informação e Fluência de Dados ──────────────────────────
const TI: TNode = {
  id: 'sz-ti', label: 'TI e Fluência de Dados', icon: '💻', tag: COMUM('SEFAZ + TJDFT TI/Dados'),
  children: [
    code('Bancos de Dados', 'TI-01', 'Banco de Dados Relacional', [
      'Modelagem Relacional', 'Normalização', 'Integridade Referencial e Transações ACID', 'SQL',
    ], { label: 'Banco de Dados' }),
    code('Ciência de Dados', 'TI-02', 'Ciência e Análise de Dados', [
      'BI e Data Warehouse', 'Data Lake e ETL/ELT', 'OLAP', 'Mineração de Dados',
      'Big Data', 'Machine Learning',
    ]),
    code('Engenharia de Software', 'TI-03', 'Engenharia de Software e Desenvolvimento', [
      'Modelos de Processo (Tradicionais e Ágeis)', 'Ciclo de Vida de Software',
      'APIs e Web Services', 'Arquitetura de Sistemas Web',
    ], { label: 'Eng. de Software e Desenvolvimento' }),
    code('Segurança da Informação', 'TI-04', 'Segurança da Informação e Governança', [
      'Criptografia e Certificação Digital', 'Gestão de Identidade e Acesso', 'ISO 27001/27002',
      'Privacidade e Proteção de Dados', 'COBIT e ITIL',
    ], { label: 'Segurança e Governança' }),
  ],
}

// ── 6. Economia, Finanças Públicas e Direito Financeiro ──────────────────────
const ECONOMIA: TNode = {
  id: 'sz-economia', label: 'Economia e Finanças Públicas', icon: '💰', tag: PARCIAL('TJDFT ADM: parcial'),
  children: [
    code('Direito Financeiro', 'EFD-01', 'Finanças Públicas e Direito Financeiro', [
      'Funções do Estado', 'Orçamento Público', 'LRF (LC 101/2000)', 'Receitas Públicas',
      'Despesas Públicas e Estágios', 'Restos a Pagar', 'Créditos Adicionais',
    ], { label: 'Finanças Públicas e Dir. Financeiro', tag: COMUM('SEFAZ + TJDFT ADM') }),
    code('Microeconomia', 'EFD-02', 'Microeconomia', [
      'Oferta, Demanda e Equilíbrio de Mercado', 'Elasticidade', 'Teoria do Consumidor',
      'Teoria da Firma', 'Estruturas de Mercado',
    ], { tag: EXCLUSIVO() }),
    code('Macroeconomia', 'EFD-03', 'Macroeconomia', [
      'Contabilidade Nacional', 'Política Fiscal', 'Política Monetária', 'Inflação',
      'Balanço de Pagamentos',
    ], { tag: EXCLUSIVO() }),
  ],
}

// ── 7. Matemática Financeira, Estatística e Raciocínio Lógico ────────────────
const EXATAS: TNode = {
  id: 'sz-exatas', label: 'Mat. Financeira, Estatística e RL', icon: '🧮', tag: EXCLUSIVO('SEFAZ / TI Dados'),
  children: [
    code('Raciocínio Lógico', 'EXA-01', 'Estruturas Lógicas', [
      'Tabelas-Verdade', 'Equivalências e Negações', 'Diagramas Lógicos',
      'Análise Combinatória', 'Lógica de Argumentação',
    ], { label: 'Raciocínio Lógico' }),
    code('Matemática Financeira', 'EXA-02', 'Matemática Financeira', [
      'Juros Simples e Compostos', 'Taxas Nominal, Efetiva, Equivalente e Real', 'Descontos',
      'Séries de Pagamentos', 'Sistemas de Amortização (SAC e Price)', 'VPL e TIR',
    ]),
    code('Estatística', 'EXA-03', 'Estatística Inferencial', [
      'Estatística Descritiva', 'Probabilidade', 'Variáveis Aleatórias e Distribuições',
      'Amostragem', 'Testes de Hipóteses', 'Correlação e Regressão Linear',
    ], { label: 'Estatística' }),
  ],
}

// ── 8. Direito Tributário ────────────────────────────────────────────────────
const DT = 'Direito Tributário'
const TRIBUTARIO: TNode = {
  id: 'sz-dir-trib', label: DT, disc: DT, icon: '🧾', tag: EXCLUSIVO(),
  children: chain([
    code(DT, 'TRI-01', 'Sistema Tributário Nacional', [
      'Princípios Constitucionais Tributários', 'Imunidades Tributárias',
    ], { label: 'Sistema Tributário Nacional na CF/88' }),
    code(DT, 'TRI-02', 'Competência Tributária', [
      'Repartição de Competências Tributárias', 'Repartição das Receitas Tributárias',
    ]),
    code(DT, 'TRI-03', 'Legislação Tributária', [
      'Fontes do Direito Tributário', 'Vigência e Aplicação', 'Interpretação e Integração',
    ]),
    code(DT, 'TRI-04', 'Obrigação Tributária', [
      'Fato Gerador', 'Sujeição Ativa e Passiva', 'Solidariedade, Capacidade e Domicílio',
      'Responsabilidade Tributária',
    ]),
    code(DT, 'TRI-05', 'Crédito Tributário', [
      'Lançamento', 'Suspensão da Exigibilidade', 'Extinção do Crédito Tributário',
      'Exclusão do Crédito (Isenção e Anistia)',
    ]),
    code(DT, 'TRI-06', 'Administração Tributária', [
      'Fiscalização', 'Dívida Ativa', 'Certidões Negativas', 'Garantias e Privilégios do Crédito',
    ]),
    code(DT, 'TRI-07', 'Reforma Tributária', [
      'IBS e CBS', 'Imposto Seletivo', 'Comitê Gestor do IBS', 'Regras de Transição',
    ], { label: 'Reforma Tributária (EC 132/23)' }),
  ]),
}

// ── 9. Legislação Tributária Distrital ───────────────────────────────────────
const LT = 'Legislação Tributária do DF'
const LEGISLACAO_DF: TNode = {
  id: 'sz-leg-df', label: 'Legislação Tributária do DF', disc: LT, icon: '🏙️', tag: EXCLUSIVO(),
  children: chain([
    code(LT, 'LTE-01', 'ICMS', [
      'Fato Gerador e Base de Cálculo do ICMS', 'Não Cumulatividade', 'Alíquotas e DIFAL',
      'Substituição Tributária (ICMS-ST)', 'CONFAZ e Simples Nacional',
    ]),
    code(LT, 'LTE-02', 'IPVA e ITCMD', ['IPVA', 'ITCMD']),
    code(LT, 'LTE-03', 'Obrigações Acessórias e Documentos Fiscais', [
      'NF-e e NFC-e', 'CT-e e MDF-e', 'EFD ICMS/IPI',
    ], { label: 'Obrigações Acessórias e DF-e' }),
    code(LT, 'LTE-04', 'Processo Administrativo Fiscal', [
      'Auto de Infração', 'Impugnação e Recursos', 'Instâncias de Julgamento', 'Consulta Tributária',
    ], { label: 'Processo Administrativo Fiscal (PAF)' }),
  ]),
}

// ── 10. Contabilidade (CTB-03 em diante: a enviar) ───────────────────────────
const CG = 'Contabilidade Geral'
const CONTABILIDADE: TNode = {
  id: 'sz-contab', label: 'Contabilidade', disc: CG, icon: '📒', tag: EXCLUSIVO(),
  children: chain([
    code(CG, 'CTB-01', 'Estrutura Conceitual (CPC 00)', [
      'Características Qualitativas', 'Ativo, Passivo e Patrimônio Líquido', 'Receitas e Despesas',
    ]),
    code(CG, 'CTB-02', 'Escrituração e Balanço Patrimonial', [
      'Partidas Dobradas e Fatos Contábeis', 'Plano de Contas',
      'Ativo e Passivo Circulante e Não Circulante', 'Reservas de Patrimônio Líquido',
    ]),
  ]),
}

export const SKILL_FOREST_SEFAZ: TNode[] = [
  ...PORTUGUES,
  CONSTITUCIONAL,
  ADMINISTRATIVO,
  CIVIL_EMP_PENAL,
  TI,
  ECONOMIA,
  EXATAS,
  TRIBUTARIO,
  LEGISLACAO_DF,
  CONTABILIDADE,
]

// Mapa disciplina -> matérias, mesclado ao `disc` do store (seletores de Registrar).
export const SEFAZ_DISC: Record<string, string[]> = (() => {
  const map: Record<string, string[]> = {}
  const walk = (n: TNode) => {
    if (n.disc && n.mat) {
      if (!map[n.disc]) map[n.disc] = []
      if (!map[n.disc].includes(n.mat)) map[n.disc].push(n.mat)
    }
    n.children?.forEach(walk)
  }
  SKILL_FOREST_SEFAZ.forEach(walk)
  return map
})()

// Disciplina → grupo da árvore (raízes sem `disc`, ex.: "Economia e Finanças
// Públicas" reúne Direito Financeiro, Microeconomia e Macroeconomia). Usado nas
// listas de disciplina para que o nome do grupo também apareça.
export const DISC_GROUP: Record<string, string> = (() => {
  const map: Record<string, string> = {}
  for (const root of SKILL_FOREST_SEFAZ) {
    if (root.disc) continue
    const walk = (n: TNode) => {
      if (n.disc && n.disc !== root.label) map[n.disc] = root.label
      n.children?.forEach(walk)
    }
    walk(root)
  }
  return map
})()

/** Rótulo para listas: "Direito Financeiro · Economia e Finanças Públicas". */
export function discOptionLabel(disc: string): string {
  const g = DISC_GROUP[disc]
  return g ? `${disc} · ${g}` : disc
}
