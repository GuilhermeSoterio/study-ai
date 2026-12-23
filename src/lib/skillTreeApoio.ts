import type { TNode } from './types'

// Árvore de Habilidades — Apoio Administrativo (GDF).
// Fonte: conteúdo programático do edital colado pelo usuário (2026-12-23), 8 tópicos
// numerados (1 a 8) + Português.
//
// Regra pedida pelo usuário: cada índice do edital (1.1, 1.2…) é uma matéria a
// estudar, em sequência (uma destrava a próxima), sem sub-matérias.

const slug = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

type Item = [cod: string, mat: string]

function code(disc: string, [cod, mat]: Item): TNode {
  return { id: `apa-${slug(cod)}`, label: `${cod} ${mat}`, disc, mat }
}

function chain(nodes: TNode[]): TNode[] {
  for (let i = nodes.length - 2; i >= 0; i--) {
    nodes[i].children = [...(nodes[i].children ?? []), nodes[i + 1]]
  }
  return nodes.length ? [nodes[0]] : []
}

function root(id: string, disc: string, icon: string, items: Item[], label = disc): TNode {
  return { id: `apa-${id}`, label, disc, icon, children: chain(items.map(it => code(disc, it))) }
}

// Português: o edital colado não traz o conteúdo; usa os mesmos nomes de matéria da
// Cofen, para o progresso já registrado em Língua Portuguesa contar aqui.
const PORTUGUES = root('portugues', 'Língua Portuguesa', '📝', [
  ['P.1', 'Compreensão e Interpretação de Textos'],
  ['P.2', 'Tipologia e Gêneros Textuais'],
  ['P.3', 'Ortografia e Acentuação Gráfica'],
  ['P.4', 'Coesão e Coerência'],
  ['P.5', 'Classes de Palavras'],
  ['P.6', 'Sintaxe da Oração e do Período'],
  ['P.7', 'Concordância Verbal e Nominal'],
  ['P.8', 'Regência e Crase'],
  ['P.9', 'Pontuação'],
  ['P.10', 'Significação das Palavras'],
  ['P.11', 'Reescrita de Frases e Parágrafos'],
])

const ORGANIZACAO = root('organizacao', 'Organização do Trabalho e Melhoria de Processos', '🗂️', [
  ['1.1', 'Organização de Rotinas Administrativas'],
  ['1.2', 'Planejamento'],
  ['1.3', 'Mapeamento e Melhoria de Processos'],
  ['1.4', 'Organização e Análise de Dados'],
  ['1.5', 'Controles Internos'],
], '1 Organização do Trabalho e Melhoria de Processos')

const PROCESSO = root('processo', 'Processo Administrativo e Probidade', '⚖️', [
  ['2.1', 'Processo Administrativo no DF (Lei 9.784/1999)'],
  ['2.2', 'Instrução de Processos'],
  ['2.3', 'Improbidade Administrativa (Lei 8.429/1992)'],
], '2 Processo Administrativo e Probidade')

const REDACAO = root('redacao', 'Redação Oficial e Atendimento ao Público', '✍️', [
  ['3.1', 'Manual de Comunicação Oficial do GDF'],
  ['3.2', 'Atributos da Redação Oficial'],
  ['3.3', 'Documentos Oficiais e E-mail Corporativo'],
  ['3.4', 'Atendimento aos Usuários e à Comunidade Escolar'],
], '3 Redação Oficial e Atendimento ao Público')

const MATERIAIS = root('materiais', 'Administração de Materiais e Patrimônio', '📦', [
  ['4.1', 'Classificação de Materiais e Controle de Estoques'],
  ['4.2', 'Recebimento, Armazenagem e Distribuição de Materiais'],
  ['4.3', 'Gestão Patrimonial'],
], '4 Administração de Materiais e Patrimônio')

const DOCUMENTOS = root('documentos', 'Gestão de Documentos e Informações', '🗄️', [
  ['5.1', 'Noções de Arquivologia'],
  ['5.2', 'Protocolo'],
  ['5.3', 'Avaliação e Destinação de Documentos (Lei Distrital 2.545/2000)'],
  ['5.4', 'Conservação e Digitalização de Documentos'],
  ['5.5', 'SEI-GDF'],
  ['5.6', 'Acesso à Informação (Lei Distrital 4.990/2012)'],
  ['5.7', 'Proteção de Dados Pessoais (LGPD)'],
], '5 Gestão de Documentos e Informações')

const ORCAMENTO = root('orcamento', 'Administração Orçamentária e Financeira', '💰', [
  ['6.1', 'PPA, LDO e LOA'],
  ['6.2', 'Receitas e Despesas Públicas'],
  ['6.3', 'Execução Orçamentária e Prestação de Contas'],
], '6 Administração Orçamentária e Financeira')

const CONTRATACOES = root('contratacoes', 'Apoio às Contratações Públicas', '📑', [
  ['7.1', 'Licitação, Contratação Direta e Planejamento'],
  ['7.2', 'Pesquisa de Preços e Planilhas Comparativas'],
  ['7.3', 'Gestão e Fiscalização Contratual'],
], '7 Apoio às Contratações Públicas')

const INFORMATICA = root('informatica', 'Informática Aplicada', '💻', [
  ['8.1', 'Windows 11'],
  ['8.2', 'Textos, Planilhas e Apresentações'],
  ['8.3', 'Internet, Navegadores e E-mail'],
  ['8.4', 'Armazenamento em Nuvem'],
  ['8.5', 'Segurança da Informação'],
  ['8.6', 'IA Generativa'],
], '8 Informática Aplicada')

export const SKILL_FOREST_APOIO: TNode[] = [
  PORTUGUES, ORGANIZACAO, PROCESSO, REDACAO, MATERIAIS, DOCUMENTOS, ORCAMENTO, CONTRATACOES, INFORMATICA,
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
