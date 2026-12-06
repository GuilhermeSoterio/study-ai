import type { TNode } from './types'

// Árvore de Habilidades — BACEN (Analista — Tecnologia da Informação)
// Fonte de verdade do seed_skill_tree_bacen.sql.
// Ao editar aqui, regenere o seed com: node scripts/gen-seed-bacen.mjs
export const SKILL_FOREST_BACEN: TNode[] = [
  {
    id: 'lp', label: 'Língua Portuguesa', disc: 'Língua Portuguesa', icon: '📖',
    children: [
      {
        id: 'interp', label: 'Interpretação e Compreensão de Textos', disc: 'Língua Portuguesa', mat: 'Interpretação e Compreensão de Textos',
        children: [
          { id: 'tipologia', label: 'Tipologia e Gêneros Textuais', disc: 'Língua Portuguesa', mat: 'Tipologia e Gêneros Textuais' },
          { id: 'coesao',    label: 'Coesão e Coerência',           disc: 'Língua Portuguesa', mat: 'Coesão e Coerência' },
        ],
      },
      { id: 'classes-pal', label: 'Classes de Palavras', disc: 'Língua Portuguesa', mat: 'Classes de Palavras' },
      {
        id: 'sintaxe-lp', label: 'Sintaxe', disc: 'Língua Portuguesa', mat: 'Sintaxe',
        children: [
          { id: 'concordancia', label: 'Concordância Verbal e Nominal', disc: 'Língua Portuguesa', mat: 'Concordância Verbal e Nominal' },
          {
            id: 'regencia', label: 'Regência Verbal e Nominal', disc: 'Língua Portuguesa', mat: 'Regência Verbal e Nominal',
            children: [
              { id: 'crase', label: 'Crase', disc: 'Língua Portuguesa', mat: 'Crase' },
            ],
          },
          { id: 'colocacao-pron', label: 'Colocação Pronominal', disc: 'Língua Portuguesa', mat: 'Colocação Pronominal' },
          { id: 'pontuacao',      label: 'Pontuação',            disc: 'Língua Portuguesa', mat: 'Pontuação' },
        ],
      },
      {
        id: 'semantica', label: 'Semântica e Significação', disc: 'Língua Portuguesa', mat: 'Semântica e Significação',
        children: [
          { id: 'reescrita', label: 'Reescrita e Equivalência Textual', disc: 'Língua Portuguesa', mat: 'Reescrita e Equivalência Textual' },
        ],
      },
    ],
  },
  {
    id: 'logica', label: 'Lógica', disc: 'Lógica', icon: '🧠',
    children: [
      {
        id: 'estruturas-log', label: 'Estruturas Lógicas', disc: 'Lógica', mat: 'Estruturas Lógicas',
        children: [
          {
            id: 'proposicoes', label: 'Proposições e Conectivos', disc: 'Lógica', mat: 'Proposições e Conectivos',
            children: [
              { id: 'tabelas-verdade', label: 'Tabelas-Verdade', disc: 'Lógica', mat: 'Tabelas-Verdade' },
            ],
          },
          { id: 'equivalencias', label: 'Equivalências e Negações', disc: 'Lógica', mat: 'Equivalências e Negações' },
        ],
      },
      { id: 'argumentacao', label: 'Argumentação e Inferências',     disc: 'Lógica', mat: 'Argumentação e Inferências' },
      { id: 'prob-rl',      label: 'Problemas de Raciocínio Lógico', disc: 'Lógica', mat: 'Problemas de Raciocínio Lógico' },
    ],
  },
  {
    id: 'estatistica', label: 'Estatística', disc: 'Estatística', icon: '📊',
    children: [
      {
        id: 'est-descritiva', label: 'Estatística Descritiva', disc: 'Estatística', mat: 'Estatística Descritiva',
        children: [
          { id: 'dist-freq',    label: 'Distribuição de Frequências',  disc: 'Estatística', mat: 'Distribuição de Frequências' },
          { id: 'tend-central', label: 'Medidas de Tendência Central', disc: 'Estatística', mat: 'Medidas de Tendência Central' },
          { id: 'dispersao',    label: 'Medidas de Dispersão',         disc: 'Estatística', mat: 'Medidas de Dispersão' },
        ],
      },
      {
        id: 'probabilidade', label: 'Probabilidade', disc: 'Estatística', mat: 'Probabilidade',
        children: [
          { id: 'var-aleatorias', label: 'Variáveis Aleatórias e Distribuições', disc: 'Estatística', mat: 'Variáveis Aleatórias e Distribuições' },
        ],
      },
    ],
  },
  {
    id: 'dir-adm', label: 'Direito Administrativo', disc: 'Direito Administrativo', icon: '⚖️',
    children: [
      {
        id: 'estado-gov', label: 'Estado, Governo e Administração Pública', disc: 'Direito Administrativo', mat: 'Estado, Governo e Administração Pública',
        children: [
          { id: 'org-adm', label: 'Organização Administrativa', disc: 'Direito Administrativo', mat: 'Organização Administrativa' },
        ],
      },
      { id: 'poderes-adm', label: 'Poderes Administrativos', disc: 'Direito Administrativo', mat: 'Poderes Administrativos' },
      { id: 'atos-adm',    label: 'Atos Administrativos',    disc: 'Direito Administrativo', mat: 'Atos Administrativos' },
      { id: 'agentes-pub', label: 'Agentes Públicos',        disc: 'Direito Administrativo', mat: 'Agentes Públicos' },
      { id: 'serv-pub',    label: 'Serviços Públicos',       disc: 'Direito Administrativo', mat: 'Serviços Públicos' },
      { id: 'resp-improb', label: 'Responsabilidade e Improbidade Administrativa', disc: 'Direito Administrativo', mat: 'Responsabilidade e Improbidade Administrativa' },
      { id: 'etica-pub',   label: 'Ética e Conduta Pública', disc: 'Direito Administrativo', mat: 'Ética e Conduta Pública' },
      {
        id: 'transparencia', label: 'Transparência e Acesso à Informação', disc: 'Direito Administrativo', mat: 'Transparência e Acesso à Informação',
        children: [
          { id: 'lgpd', label: 'Proteção de Dados e LGPD', disc: 'Direito Administrativo', mat: 'Proteção de Dados e LGPD' },
        ],
      },
    ],
  },
  {
    id: 'micro', label: 'Microeconomia', disc: 'Microeconomia', icon: '📈',
    children: [
      { id: 'fund-economia', label: 'Fundamentos da Economia', disc: 'Microeconomia', mat: 'Fundamentos da Economia' },
      {
        id: 'oferta-demanda', label: 'Oferta, Demanda e Equilíbrio de Mercado', disc: 'Microeconomia', mat: 'Oferta, Demanda e Equilíbrio de Mercado',
        children: [
          { id: 'elasticidade', label: 'Elasticidade', disc: 'Microeconomia', mat: 'Elasticidade' },
        ],
      },
      { id: 'teoria-consumidor', label: 'Teoria do Consumidor', disc: 'Microeconomia', mat: 'Teoria do Consumidor' },
      {
        id: 'teoria-firma', label: 'Teoria da Firma', disc: 'Microeconomia', mat: 'Teoria da Firma',
        children: [
          { id: 'custos-prod',    label: 'Custos de Produção',    disc: 'Microeconomia', mat: 'Custos de Produção' },
          { id: 'estrut-mercado', label: 'Estruturas de Mercado', disc: 'Microeconomia', mat: 'Estruturas de Mercado' },
        ],
      },
      { id: 'eficiencia', label: 'Eficiência Econômica e Bem-Estar', disc: 'Microeconomia', mat: 'Eficiência Econômica e Bem-Estar' },
    ],
  },
  {
    id: 'macro', label: 'Macroeconomia', disc: 'Macroeconomia', icon: '🏦',
    children: [
      { id: 'cont-nacional', label: 'Contabilidade Nacional', disc: 'Macroeconomia', mat: 'Contabilidade Nacional' },
      {
        id: 'moeda', label: 'Moeda e Sistema Monetário', disc: 'Macroeconomia', mat: 'Moeda e Sistema Monetário',
        children: [
          { id: 'oferta-monetaria', label: 'Oferta Monetária e Multiplicador', disc: 'Macroeconomia', mat: 'Oferta Monetária e Multiplicador' },
          { id: 'pol-monetaria',    label: 'Política Monetária',              disc: 'Macroeconomia', mat: 'Política Monetária' },
        ],
      },
      {
        id: 'balanco-pag', label: 'Balanço de Pagamentos', disc: 'Macroeconomia', mat: 'Balanço de Pagamentos',
        children: [
          { id: 'setor-externo', label: 'Setor Externo', disc: 'Macroeconomia', mat: 'Setor Externo' },
        ],
      },
    ],
  },
  {
    id: 'cdados', label: 'Ciência de Dados', disc: 'Ciência de Dados', icon: '🤖',
    children: [
      {
        id: 'fund-cdados', label: 'Fundamentos de Ciência de Dados', disc: 'Ciência de Dados', mat: 'Fundamentos de Ciência de Dados',
        children: [
          { id: 'qualidade-dados', label: 'Qualidade e Preparação de Dados', disc: 'Ciência de Dados', mat: 'Qualidade e Preparação de Dados' },
        ],
      },
      {
        id: 'ml', label: 'Machine Learning', disc: 'Ciência de Dados', mat: 'Machine Learning',
        children: [
          { id: 'supervisionado',     label: 'Aprendizado Supervisionado',     disc: 'Ciência de Dados', mat: 'Aprendizado Supervisionado' },
          { id: 'nao-supervisionado', label: 'Aprendizado Não Supervisionado', disc: 'Ciência de Dados', mat: 'Aprendizado Não Supervisionado' },
          {
            id: 'deep-learning', label: 'Deep Learning e Redes Neurais', disc: 'Ciência de Dados', mat: 'Deep Learning e Redes Neurais',
            children: [
              { id: 'nlp', label: 'Processamento de Linguagem Natural', disc: 'Ciência de Dados', mat: 'Processamento de Linguagem Natural' },
            ],
          },
          { id: 'mlops', label: 'MLOps', disc: 'Ciência de Dados', mat: 'MLOps' },
        ],
      },
      { id: 'big-data', label: 'Big Data',             disc: 'Ciência de Dados', mat: 'Big Data' },
      { id: 'ia-gen',   label: 'IA Generativa e LLMs', disc: 'Ciência de Dados', mat: 'IA Generativa e LLMs' },
      {
        id: 'gov-ia', label: 'Governança de IA', disc: 'Ciência de Dados', mat: 'Governança de IA',
        children: [
          { id: 'etica-ia', label: 'Ética, Transparência e Explicabilidade em IA', disc: 'Ciência de Dados', mat: 'Ética, Transparência e Explicabilidade em IA' },
        ],
      },
    ],
  },
  {
    id: 'seg-info', label: 'Segurança da Informação', disc: 'Segurança da Informação', icon: '🔐',
    children: [
      { id: 'fund-seg', label: 'Fundamentos de Segurança da Informação', disc: 'Segurança da Informação', mat: 'Fundamentos de Segurança da Informação' },
      {
        id: 'iam', label: 'Gestão de Identidade e Acesso', disc: 'Segurança da Informação', mat: 'Gestão de Identidade e Acesso',
        children: [
          { id: 'autent-autoriz', label: 'Autenticação e Autorização', disc: 'Segurança da Informação', mat: 'Autenticação e Autorização' },
        ],
      },
      { id: 'cripto',       label: 'Criptografia e Certificação Digital', disc: 'Segurança da Informação', mat: 'Criptografia e Certificação Digital' },
      { id: 'seg-apps',     label: 'Segurança de Aplicações',            disc: 'Segurança da Informação', mat: 'Segurança de Aplicações' },
      { id: 'seg-redes',    label: 'Segurança de Redes',                 disc: 'Segurança da Informação', mat: 'Segurança de Redes' },
      { id: 'ataques-vuln', label: 'Ataques e Vulnerabilidades',         disc: 'Segurança da Informação', mat: 'Ataques e Vulnerabilidades' },
      {
        id: 'monit-ameacas', label: 'Monitoramento e Detecção de Ameaças', disc: 'Segurança da Informação', mat: 'Monitoramento e Detecção de Ameaças',
        children: [
          { id: 'resp-incidentes', label: 'Gestão e Resposta a Incidentes', disc: 'Segurança da Informação', mat: 'Gestão e Resposta a Incidentes' },
        ],
      },
      { id: 'frameworks-seg', label: 'Frameworks e Boas Práticas de Segurança', disc: 'Segurança da Informação', mat: 'Frameworks e Boas Práticas de Segurança' },
      { id: 'seg-nuvem',      label: 'Segurança em Nuvem e Containers',         disc: 'Segurança da Informação', mat: 'Segurança em Nuvem e Containers' },
      { id: 'privacidade',    label: 'Privacidade e Proteção de Dados',         disc: 'Segurança da Informação', mat: 'Privacidade e Proteção de Dados' },
    ],
  },
  {
    id: 'eng-soft', label: 'Engenharia de Software', disc: 'Engenharia de Software', icon: '🛠️',
    children: [
      { id: 'fund-eng-soft', label: 'Fundamentos de Engenharia de Software', disc: 'Engenharia de Software', mat: 'Fundamentos de Engenharia de Software' },
      { id: 'eng-requisitos',   label: 'Engenharia de Requisitos',                   disc: 'Engenharia de Software', mat: 'Engenharia de Requisitos' },
      { id: 'modelos-processo', label: 'Modelos de Processo (Tradicionais e Ágeis)', disc: 'Engenharia de Software', mat: 'Modelos de Processo (Tradicionais e Ágeis)' },
      {
        id: 'arq-software', label: 'Arquitetura de Software', disc: 'Engenharia de Software', mat: 'Arquitetura de Software',
        children: [
          { id: 'arq-web', label: 'Arquitetura de Sistemas Web', disc: 'Engenharia de Software', mat: 'Arquitetura de Sistemas Web' },
          {
            id: 'apis', label: 'APIs e Web Services', disc: 'Engenharia de Software', mat: 'APIs e Web Services',
            children: [
              { id: 'rest-graphql', label: 'REST, GraphQL e Comunicação entre Serviços', disc: 'Engenharia de Software', mat: 'REST, GraphQL e Comunicação entre Serviços' },
            ],
          },
          { id: 'microsservicos', label: 'Microsserviços',                  disc: 'Engenharia de Software', mat: 'Microsserviços' },
          { id: 'event-driven',   label: 'Arquitetura Orientada a Eventos', disc: 'Engenharia de Software', mat: 'Arquitetura Orientada a Eventos' },
          {
            id: 'sist-distribuidos', label: 'Sistemas Distribuídos', disc: 'Engenharia de Software', mat: 'Sistemas Distribuídos',
            children: [
              { id: 'escalabilidade', label: 'Escalabilidade, Disponibilidade e Tolerância a Falhas', disc: 'Engenharia de Software', mat: 'Escalabilidade, Disponibilidade e Tolerância a Falhas' },
            ],
          },
        ],
      },
      {
        id: 'programacao', label: 'Programação e Desenvolvimento de Software', disc: 'Engenharia de Software', mat: 'Programação e Desenvolvimento de Software',
        children: [
          { id: 'prog-assinc',  label: 'Programação Assíncrona', disc: 'Engenharia de Software', mat: 'Programação Assíncrona' },
          { id: 'python',       label: 'Python',                 disc: 'Engenharia de Software', mat: 'Python' },
          { id: 'java',         label: 'Java',                   disc: 'Engenharia de Software', mat: 'Java' },
          { id: 'padroes-proj', label: 'Padrões de Projeto',     disc: 'Engenharia de Software', mat: 'Padrões de Projeto' },
        ],
      },
      {
        id: 'testes', label: 'Testes de Software', disc: 'Engenharia de Software', mat: 'Testes de Software',
        children: [
          { id: 'tdd-bdd', label: 'TDD e BDD', disc: 'Engenharia de Software', mat: 'TDD e BDD' },
        ],
      },
      {
        id: 'devops', label: 'DevOps e DevSecOps', disc: 'Engenharia de Software', mat: 'DevOps e DevSecOps',
        children: [
          { id: 'cicd', label: 'CI/CD',                    disc: 'Engenharia de Software', mat: 'CI/CD' },
          { id: 'git',  label: 'Controle de Versão e Git', disc: 'Engenharia de Software', mat: 'Controle de Versão e Git' },
        ],
      },
      { id: 'ux-ui', label: 'UX/UI',                       disc: 'Engenharia de Software', mat: 'UX/UI' },
      { id: 'dlt',   label: 'Tecnologias Emergentes e DLT', disc: 'Engenharia de Software', mat: 'Tecnologias Emergentes e DLT' },
    ],
  },
  {
    id: 'infra', label: 'Infraestrutura em TI', disc: 'Infraestrutura em TI', icon: '🖥️',
    children: [
      {
        id: 'fund-redes', label: 'Fundamentos de Redes', disc: 'Infraestrutura em TI', mat: 'Fundamentos de Redes',
        children: [
          { id: 'protocolos', label: 'Protocolos de Comunicação', disc: 'Infraestrutura em TI', mat: 'Protocolos de Comunicação' },
          { id: 'serv-rede',  label: 'Serviços de Rede',          disc: 'Infraestrutura em TI', mat: 'Serviços de Rede' },
        ],
      },
      {
        id: 'so', label: 'Sistemas Operacionais', disc: 'Infraestrutura em TI', mat: 'Sistemas Operacionais',
        children: [
          { id: 'windows-server', label: 'Windows Server', disc: 'Infraestrutura em TI', mat: 'Windows Server' },
          { id: 'linux',          label: 'Linux',          disc: 'Infraestrutura em TI', mat: 'Linux' },
        ],
      },
      {
        id: 'ldap-ad', label: 'Diretórios, LDAP e Active Directory', disc: 'Infraestrutura em TI', mat: 'Diretórios, LDAP e Active Directory',
        children: [
          { id: 'serv-identidade', label: 'Autenticação e Serviços de Identidade', disc: 'Infraestrutura em TI', mat: 'Autenticação e Serviços de Identidade' },
        ],
      },
      {
        id: 'virtualizacao', label: 'Virtualização', disc: 'Infraestrutura em TI', mat: 'Virtualização',
        children: [
          {
            id: 'containers', label: 'Containers e Docker', disc: 'Infraestrutura em TI', mat: 'Containers e Docker',
            children: [
              { id: 'k8s', label: 'Kubernetes e Orquestração', disc: 'Infraestrutura em TI', mat: 'Kubernetes e Orquestração' },
            ],
          },
        ],
      },
      {
        id: 'nuvem', label: 'Computação em Nuvem', disc: 'Infraestrutura em TI', mat: 'Computação em Nuvem',
        children: [
          { id: 'iaas-paas-saas', label: 'IaaS, PaaS e SaaS', disc: 'Infraestrutura em TI', mat: 'IaaS, PaaS e SaaS' },
        ],
      },
      {
        id: 'iac', label: 'Infrastructure as Code', disc: 'Infraestrutura em TI', mat: 'Infrastructure as Code',
        children: [
          { id: 'automacao-infra',   label: 'Automação de Infraestrutura',              disc: 'Infraestrutura em TI', mat: 'Automação de Infraestrutura' },
          { id: 'ferramentas-infra', label: 'Ferramentas de Infraestrutura e Automação', disc: 'Infraestrutura em TI', mat: 'Ferramentas de Infraestrutura e Automação' },
        ],
      },
      {
        id: 'observabilidade', label: 'Monitoramento e Observabilidade', disc: 'Infraestrutura em TI', mat: 'Monitoramento e Observabilidade',
        children: [
          { id: 'logging-apm', label: 'Logging e APM', disc: 'Infraestrutura em TI', mat: 'Logging e APM' },
        ],
      },
      {
        id: 'alta-disp', label: 'Alta Disponibilidade e Tolerância a Falhas', disc: 'Infraestrutura em TI', mat: 'Alta Disponibilidade e Tolerância a Falhas',
        children: [
          { id: 'continuidade', label: 'Continuidade de Operações', disc: 'Infraestrutura em TI', mat: 'Continuidade de Operações' },
        ],
      },
    ],
  },
  {
    id: 'bd', label: 'Bancos de Dados', disc: 'Bancos de Dados', icon: '🗄️',
    children: [
      {
        id: 'fund-bd', label: 'Fundamentos de Banco de Dados', disc: 'Bancos de Dados', mat: 'Fundamentos de Banco de Dados',
        children: [
          { id: 'modelagem-rel', label: 'Modelagem Relacional', disc: 'Bancos de Dados', mat: 'Modelagem Relacional' },
          { id: 'sql',           label: 'SQL',                  disc: 'Bancos de Dados', mat: 'SQL' },
          { id: 'sgbd-rel',      label: 'SGBDs Relacionais',    disc: 'Bancos de Dados', mat: 'SGBDs Relacionais' },
        ],
      },
      { id: 'nosql', label: 'Bancos NoSQL', disc: 'Bancos de Dados', mat: 'Bancos NoSQL' },
      {
        id: 'modelagem-multi', label: 'Modelagem Multidimensional', disc: 'Bancos de Dados', mat: 'Modelagem Multidimensional',
        children: [
          { id: 'dw', label: 'Data Warehouse e Data Mart', disc: 'Bancos de Dados', mat: 'Data Warehouse e Data Mart' },
        ],
      },
      {
        id: 'data-lake', label: 'Data Lake', disc: 'Bancos de Dados', mat: 'Data Lake',
        children: [
          { id: 'data-mesh', label: 'Data Mesh', disc: 'Bancos de Dados', mat: 'Data Mesh' },
        ],
      },
    ],
  },
  {
    id: 'gestao-ti', label: 'Gestão em TI', disc: 'Gestão em TI', icon: '📋',
    children: [
      {
        id: 'gestao-agil', label: 'Gestão Ágil', disc: 'Gestão em TI', mat: 'Gestão Ágil',
        children: [
          { id: 'scrum',  label: 'Scrum',  disc: 'Gestão em TI', mat: 'Scrum' },
          { id: 'kanban', label: 'Kanban', disc: 'Gestão em TI', mat: 'Kanban' },
        ],
      },
      { id: 'gov-dados', label: 'Governança de Dados', disc: 'Gestão em TI', mat: 'Governança de Dados' },
      { id: 'itil4',     label: 'ITIL 4',              disc: 'Gestão em TI', mat: 'ITIL 4' },
    ],
  },
]

// Níveis de estudo padrão (disc -> mat -> nível), usados na tela de Conceitos.
// O usuário pode sobrescrever cada um; o valor salvo em mat_levels tem prioridade
// (0 = "sem nível" escolhido explicitamente).
export const BACEN_MAT_LEVELS: Record<string, Record<string, number>> = {
  'Engenharia de Software': {
    'Engenharia de Requisitos': 1,
    'Modelos de Processo (Tradicionais e Ágeis)': 1,
    'Testes de Software': 1,
  },
}

// Mapa disciplina -> materias derivado da arvore acima.
// Mesclado ao `disc` no carregamento do store (src/store/index.ts), para que as
// materias do BACEN aparecam nos seletores de Registrar.
export const BACEN_DISC: Record<string, string[]> = (() => {
  const map: Record<string, string[]> = {}
  const walk = (n: TNode) => {
    if (n.disc && n.mat) {
      if (!map[n.disc]) map[n.disc] = []
      if (!map[n.disc].includes(n.mat)) map[n.disc].push(n.mat)
    }
    n.children?.forEach(walk)
  }
  SKILL_FOREST_BACEN.forEach(walk)
  return map
})()
