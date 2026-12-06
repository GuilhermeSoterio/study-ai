-- Seed da Skill Tree — BACEN (Analista, Tecnologia da Informação)
-- Gerado a partir de src/lib/skillTreeBacen.ts por scripts/gen-seed-bacen.mjs
-- NÃO edite à mão: edite o .ts e rode `node scripts/gen-seed-bacen.mjs`
-- type: "discipline" = nó raiz (sem mat), "subject" = matéria (com mat)
--
-- A tabela skill_tree é global (uma árvore por instalação), então este seed
-- SUBSTITUI a árvore atual. Para voltar à árvore antiga, rode seed_skill_tree.sql.
-- Rode no Supabase SQL Editor.

BEGIN;

DELETE FROM skill_tree;

INSERT INTO skill_tree (data, version) VALUES ($$
[
  {
    "id": "lp",
    "label": "Língua Portuguesa",
    "type": "discipline",
    "disc": "Língua Portuguesa",
    "icon": "📖",
    "children": [
      {
        "id": "interp",
        "label": "Interpretação e Compreensão de Textos",
        "type": "subject",
        "disc": "Língua Portuguesa",
        "mat": "Interpretação e Compreensão de Textos",
        "children": [
          {
            "id": "tipologia",
            "label": "Tipologia e Gêneros Textuais",
            "type": "subject",
            "disc": "Língua Portuguesa",
            "mat": "Tipologia e Gêneros Textuais",
            "children": []
          },
          {
            "id": "coesao",
            "label": "Coesão e Coerência",
            "type": "subject",
            "disc": "Língua Portuguesa",
            "mat": "Coesão e Coerência",
            "children": []
          }
        ]
      },
      {
        "id": "classes-pal",
        "label": "Classes de Palavras",
        "type": "subject",
        "disc": "Língua Portuguesa",
        "mat": "Classes de Palavras",
        "children": []
      },
      {
        "id": "sintaxe-lp",
        "label": "Sintaxe",
        "type": "subject",
        "disc": "Língua Portuguesa",
        "mat": "Sintaxe",
        "children": [
          {
            "id": "concordancia",
            "label": "Concordância Verbal e Nominal",
            "type": "subject",
            "disc": "Língua Portuguesa",
            "mat": "Concordância Verbal e Nominal",
            "children": []
          },
          {
            "id": "regencia",
            "label": "Regência Verbal e Nominal",
            "type": "subject",
            "disc": "Língua Portuguesa",
            "mat": "Regência Verbal e Nominal",
            "children": [
              {
                "id": "crase",
                "label": "Crase",
                "type": "subject",
                "disc": "Língua Portuguesa",
                "mat": "Crase",
                "children": []
              }
            ]
          },
          {
            "id": "colocacao-pron",
            "label": "Colocação Pronominal",
            "type": "subject",
            "disc": "Língua Portuguesa",
            "mat": "Colocação Pronominal",
            "children": []
          },
          {
            "id": "pontuacao",
            "label": "Pontuação",
            "type": "subject",
            "disc": "Língua Portuguesa",
            "mat": "Pontuação",
            "children": []
          }
        ]
      },
      {
        "id": "semantica",
        "label": "Semântica e Significação",
        "type": "subject",
        "disc": "Língua Portuguesa",
        "mat": "Semântica e Significação",
        "children": [
          {
            "id": "reescrita",
            "label": "Reescrita e Equivalência Textual",
            "type": "subject",
            "disc": "Língua Portuguesa",
            "mat": "Reescrita e Equivalência Textual",
            "children": []
          }
        ]
      }
    ]
  },
  {
    "id": "logica",
    "label": "Lógica",
    "type": "discipline",
    "disc": "Lógica",
    "icon": "🧠",
    "children": [
      {
        "id": "estruturas-log",
        "label": "Estruturas Lógicas",
        "type": "subject",
        "disc": "Lógica",
        "mat": "Estruturas Lógicas",
        "children": [
          {
            "id": "proposicoes",
            "label": "Proposições e Conectivos",
            "type": "subject",
            "disc": "Lógica",
            "mat": "Proposições e Conectivos",
            "children": [
              {
                "id": "tabelas-verdade",
                "label": "Tabelas-Verdade",
                "type": "subject",
                "disc": "Lógica",
                "mat": "Tabelas-Verdade",
                "children": []
              }
            ]
          },
          {
            "id": "equivalencias",
            "label": "Equivalências e Negações",
            "type": "subject",
            "disc": "Lógica",
            "mat": "Equivalências e Negações",
            "children": []
          }
        ]
      },
      {
        "id": "argumentacao",
        "label": "Argumentação e Inferências",
        "type": "subject",
        "disc": "Lógica",
        "mat": "Argumentação e Inferências",
        "children": []
      },
      {
        "id": "prob-rl",
        "label": "Problemas de Raciocínio Lógico",
        "type": "subject",
        "disc": "Lógica",
        "mat": "Problemas de Raciocínio Lógico",
        "children": []
      }
    ]
  },
  {
    "id": "estatistica",
    "label": "Estatística",
    "type": "discipline",
    "disc": "Estatística",
    "icon": "📊",
    "children": [
      {
        "id": "est-descritiva",
        "label": "Estatística Descritiva",
        "type": "subject",
        "disc": "Estatística",
        "mat": "Estatística Descritiva",
        "children": [
          {
            "id": "dist-freq",
            "label": "Distribuição de Frequências",
            "type": "subject",
            "disc": "Estatística",
            "mat": "Distribuição de Frequências",
            "children": []
          },
          {
            "id": "tend-central",
            "label": "Medidas de Tendência Central",
            "type": "subject",
            "disc": "Estatística",
            "mat": "Medidas de Tendência Central",
            "children": []
          },
          {
            "id": "dispersao",
            "label": "Medidas de Dispersão",
            "type": "subject",
            "disc": "Estatística",
            "mat": "Medidas de Dispersão",
            "children": []
          }
        ]
      },
      {
        "id": "probabilidade",
        "label": "Probabilidade",
        "type": "subject",
        "disc": "Estatística",
        "mat": "Probabilidade",
        "children": [
          {
            "id": "var-aleatorias",
            "label": "Variáveis Aleatórias e Distribuições",
            "type": "subject",
            "disc": "Estatística",
            "mat": "Variáveis Aleatórias e Distribuições",
            "children": []
          }
        ]
      }
    ]
  },
  {
    "id": "dir-adm",
    "label": "Direito Administrativo",
    "type": "discipline",
    "disc": "Direito Administrativo",
    "icon": "⚖️",
    "children": [
      {
        "id": "estado-gov",
        "label": "Estado, Governo e Administração Pública",
        "type": "subject",
        "disc": "Direito Administrativo",
        "mat": "Estado, Governo e Administração Pública",
        "children": [
          {
            "id": "org-adm",
            "label": "Organização Administrativa",
            "type": "subject",
            "disc": "Direito Administrativo",
            "mat": "Organização Administrativa",
            "children": []
          }
        ]
      },
      {
        "id": "poderes-adm",
        "label": "Poderes Administrativos",
        "type": "subject",
        "disc": "Direito Administrativo",
        "mat": "Poderes Administrativos",
        "children": []
      },
      {
        "id": "atos-adm",
        "label": "Atos Administrativos",
        "type": "subject",
        "disc": "Direito Administrativo",
        "mat": "Atos Administrativos",
        "children": []
      },
      {
        "id": "agentes-pub",
        "label": "Agentes Públicos",
        "type": "subject",
        "disc": "Direito Administrativo",
        "mat": "Agentes Públicos",
        "children": []
      },
      {
        "id": "serv-pub",
        "label": "Serviços Públicos",
        "type": "subject",
        "disc": "Direito Administrativo",
        "mat": "Serviços Públicos",
        "children": []
      },
      {
        "id": "resp-improb",
        "label": "Responsabilidade e Improbidade Administrativa",
        "type": "subject",
        "disc": "Direito Administrativo",
        "mat": "Responsabilidade e Improbidade Administrativa",
        "children": []
      },
      {
        "id": "etica-pub",
        "label": "Ética e Conduta Pública",
        "type": "subject",
        "disc": "Direito Administrativo",
        "mat": "Ética e Conduta Pública",
        "children": []
      },
      {
        "id": "transparencia",
        "label": "Transparência e Acesso à Informação",
        "type": "subject",
        "disc": "Direito Administrativo",
        "mat": "Transparência e Acesso à Informação",
        "children": [
          {
            "id": "lgpd",
            "label": "Proteção de Dados e LGPD",
            "type": "subject",
            "disc": "Direito Administrativo",
            "mat": "Proteção de Dados e LGPD",
            "children": []
          }
        ]
      }
    ]
  },
  {
    "id": "micro",
    "label": "Microeconomia",
    "type": "discipline",
    "disc": "Microeconomia",
    "icon": "📈",
    "children": [
      {
        "id": "fund-economia",
        "label": "Fundamentos da Economia",
        "type": "subject",
        "disc": "Microeconomia",
        "mat": "Fundamentos da Economia",
        "children": []
      },
      {
        "id": "oferta-demanda",
        "label": "Oferta, Demanda e Equilíbrio de Mercado",
        "type": "subject",
        "disc": "Microeconomia",
        "mat": "Oferta, Demanda e Equilíbrio de Mercado",
        "children": [
          {
            "id": "elasticidade",
            "label": "Elasticidade",
            "type": "subject",
            "disc": "Microeconomia",
            "mat": "Elasticidade",
            "children": []
          }
        ]
      },
      {
        "id": "teoria-consumidor",
        "label": "Teoria do Consumidor",
        "type": "subject",
        "disc": "Microeconomia",
        "mat": "Teoria do Consumidor",
        "children": []
      },
      {
        "id": "teoria-firma",
        "label": "Teoria da Firma",
        "type": "subject",
        "disc": "Microeconomia",
        "mat": "Teoria da Firma",
        "children": [
          {
            "id": "custos-prod",
            "label": "Custos de Produção",
            "type": "subject",
            "disc": "Microeconomia",
            "mat": "Custos de Produção",
            "children": []
          },
          {
            "id": "estrut-mercado",
            "label": "Estruturas de Mercado",
            "type": "subject",
            "disc": "Microeconomia",
            "mat": "Estruturas de Mercado",
            "children": []
          }
        ]
      },
      {
        "id": "eficiencia",
        "label": "Eficiência Econômica e Bem-Estar",
        "type": "subject",
        "disc": "Microeconomia",
        "mat": "Eficiência Econômica e Bem-Estar",
        "children": []
      }
    ]
  },
  {
    "id": "macro",
    "label": "Macroeconomia",
    "type": "discipline",
    "disc": "Macroeconomia",
    "icon": "🏦",
    "children": [
      {
        "id": "cont-nacional",
        "label": "Contabilidade Nacional",
        "type": "subject",
        "disc": "Macroeconomia",
        "mat": "Contabilidade Nacional",
        "children": []
      },
      {
        "id": "moeda",
        "label": "Moeda e Sistema Monetário",
        "type": "subject",
        "disc": "Macroeconomia",
        "mat": "Moeda e Sistema Monetário",
        "children": [
          {
            "id": "oferta-monetaria",
            "label": "Oferta Monetária e Multiplicador",
            "type": "subject",
            "disc": "Macroeconomia",
            "mat": "Oferta Monetária e Multiplicador",
            "children": []
          },
          {
            "id": "pol-monetaria",
            "label": "Política Monetária",
            "type": "subject",
            "disc": "Macroeconomia",
            "mat": "Política Monetária",
            "children": []
          }
        ]
      },
      {
        "id": "balanco-pag",
        "label": "Balanço de Pagamentos",
        "type": "subject",
        "disc": "Macroeconomia",
        "mat": "Balanço de Pagamentos",
        "children": [
          {
            "id": "setor-externo",
            "label": "Setor Externo",
            "type": "subject",
            "disc": "Macroeconomia",
            "mat": "Setor Externo",
            "children": []
          }
        ]
      }
    ]
  },
  {
    "id": "cdados",
    "label": "Ciência de Dados",
    "type": "discipline",
    "disc": "Ciência de Dados",
    "icon": "🤖",
    "children": [
      {
        "id": "fund-cdados",
        "label": "Fundamentos de Ciência de Dados",
        "type": "subject",
        "disc": "Ciência de Dados",
        "mat": "Fundamentos de Ciência de Dados",
        "children": [
          {
            "id": "qualidade-dados",
            "label": "Qualidade e Preparação de Dados",
            "type": "subject",
            "disc": "Ciência de Dados",
            "mat": "Qualidade e Preparação de Dados",
            "children": []
          }
        ]
      },
      {
        "id": "ml",
        "label": "Machine Learning",
        "type": "subject",
        "disc": "Ciência de Dados",
        "mat": "Machine Learning",
        "children": [
          {
            "id": "supervisionado",
            "label": "Aprendizado Supervisionado",
            "type": "subject",
            "disc": "Ciência de Dados",
            "mat": "Aprendizado Supervisionado",
            "children": []
          },
          {
            "id": "nao-supervisionado",
            "label": "Aprendizado Não Supervisionado",
            "type": "subject",
            "disc": "Ciência de Dados",
            "mat": "Aprendizado Não Supervisionado",
            "children": []
          },
          {
            "id": "deep-learning",
            "label": "Deep Learning e Redes Neurais",
            "type": "subject",
            "disc": "Ciência de Dados",
            "mat": "Deep Learning e Redes Neurais",
            "children": [
              {
                "id": "nlp",
                "label": "Processamento de Linguagem Natural",
                "type": "subject",
                "disc": "Ciência de Dados",
                "mat": "Processamento de Linguagem Natural",
                "children": []
              }
            ]
          },
          {
            "id": "mlops",
            "label": "MLOps",
            "type": "subject",
            "disc": "Ciência de Dados",
            "mat": "MLOps",
            "children": []
          }
        ]
      },
      {
        "id": "big-data",
        "label": "Big Data",
        "type": "subject",
        "disc": "Ciência de Dados",
        "mat": "Big Data",
        "children": []
      },
      {
        "id": "ia-gen",
        "label": "IA Generativa e LLMs",
        "type": "subject",
        "disc": "Ciência de Dados",
        "mat": "IA Generativa e LLMs",
        "children": []
      },
      {
        "id": "gov-ia",
        "label": "Governança de IA",
        "type": "subject",
        "disc": "Ciência de Dados",
        "mat": "Governança de IA",
        "children": [
          {
            "id": "etica-ia",
            "label": "Ética, Transparência e Explicabilidade em IA",
            "type": "subject",
            "disc": "Ciência de Dados",
            "mat": "Ética, Transparência e Explicabilidade em IA",
            "children": []
          }
        ]
      }
    ]
  },
  {
    "id": "seg-info",
    "label": "Segurança da Informação",
    "type": "discipline",
    "disc": "Segurança da Informação",
    "icon": "🔐",
    "children": [
      {
        "id": "fund-seg",
        "label": "Fundamentos de Segurança da Informação",
        "type": "subject",
        "disc": "Segurança da Informação",
        "mat": "Fundamentos de Segurança da Informação",
        "children": []
      },
      {
        "id": "iam",
        "label": "Gestão de Identidade e Acesso",
        "type": "subject",
        "disc": "Segurança da Informação",
        "mat": "Gestão de Identidade e Acesso",
        "children": [
          {
            "id": "autent-autoriz",
            "label": "Autenticação e Autorização",
            "type": "subject",
            "disc": "Segurança da Informação",
            "mat": "Autenticação e Autorização",
            "children": []
          }
        ]
      },
      {
        "id": "cripto",
        "label": "Criptografia e Certificação Digital",
        "type": "subject",
        "disc": "Segurança da Informação",
        "mat": "Criptografia e Certificação Digital",
        "children": []
      },
      {
        "id": "seg-apps",
        "label": "Segurança de Aplicações",
        "type": "subject",
        "disc": "Segurança da Informação",
        "mat": "Segurança de Aplicações",
        "children": []
      },
      {
        "id": "seg-redes",
        "label": "Segurança de Redes",
        "type": "subject",
        "disc": "Segurança da Informação",
        "mat": "Segurança de Redes",
        "children": []
      },
      {
        "id": "ataques-vuln",
        "label": "Ataques e Vulnerabilidades",
        "type": "subject",
        "disc": "Segurança da Informação",
        "mat": "Ataques e Vulnerabilidades",
        "children": []
      },
      {
        "id": "monit-ameacas",
        "label": "Monitoramento e Detecção de Ameaças",
        "type": "subject",
        "disc": "Segurança da Informação",
        "mat": "Monitoramento e Detecção de Ameaças",
        "children": [
          {
            "id": "resp-incidentes",
            "label": "Gestão e Resposta a Incidentes",
            "type": "subject",
            "disc": "Segurança da Informação",
            "mat": "Gestão e Resposta a Incidentes",
            "children": []
          }
        ]
      },
      {
        "id": "frameworks-seg",
        "label": "Frameworks e Boas Práticas de Segurança",
        "type": "subject",
        "disc": "Segurança da Informação",
        "mat": "Frameworks e Boas Práticas de Segurança",
        "children": []
      },
      {
        "id": "seg-nuvem",
        "label": "Segurança em Nuvem e Containers",
        "type": "subject",
        "disc": "Segurança da Informação",
        "mat": "Segurança em Nuvem e Containers",
        "children": []
      },
      {
        "id": "privacidade",
        "label": "Privacidade e Proteção de Dados",
        "type": "subject",
        "disc": "Segurança da Informação",
        "mat": "Privacidade e Proteção de Dados",
        "children": []
      }
    ]
  },
  {
    "id": "eng-soft",
    "label": "Engenharia de Software",
    "type": "discipline",
    "disc": "Engenharia de Software",
    "icon": "🛠️",
    "children": [
      {
        "id": "fund-eng-soft",
        "label": "Fundamentos de Engenharia de Software",
        "type": "subject",
        "disc": "Engenharia de Software",
        "mat": "Fundamentos de Engenharia de Software",
        "children": []
      },
      {
        "id": "eng-requisitos",
        "label": "Engenharia de Requisitos",
        "type": "subject",
        "disc": "Engenharia de Software",
        "mat": "Engenharia de Requisitos",
        "children": []
      },
      {
        "id": "modelos-processo",
        "label": "Modelos de Processo (Tradicionais e Ágeis)",
        "type": "subject",
        "disc": "Engenharia de Software",
        "mat": "Modelos de Processo (Tradicionais e Ágeis)",
        "children": []
      },
      {
        "id": "arq-software",
        "label": "Arquitetura de Software",
        "type": "subject",
        "disc": "Engenharia de Software",
        "mat": "Arquitetura de Software",
        "children": [
          {
            "id": "arq-web",
            "label": "Arquitetura de Sistemas Web",
            "type": "subject",
            "disc": "Engenharia de Software",
            "mat": "Arquitetura de Sistemas Web",
            "children": []
          },
          {
            "id": "apis",
            "label": "APIs e Web Services",
            "type": "subject",
            "disc": "Engenharia de Software",
            "mat": "APIs e Web Services",
            "children": [
              {
                "id": "rest-graphql",
                "label": "REST, GraphQL e Comunicação entre Serviços",
                "type": "subject",
                "disc": "Engenharia de Software",
                "mat": "REST, GraphQL e Comunicação entre Serviços",
                "children": []
              }
            ]
          },
          {
            "id": "microsservicos",
            "label": "Microsserviços",
            "type": "subject",
            "disc": "Engenharia de Software",
            "mat": "Microsserviços",
            "children": []
          },
          {
            "id": "event-driven",
            "label": "Arquitetura Orientada a Eventos",
            "type": "subject",
            "disc": "Engenharia de Software",
            "mat": "Arquitetura Orientada a Eventos",
            "children": []
          },
          {
            "id": "sist-distribuidos",
            "label": "Sistemas Distribuídos",
            "type": "subject",
            "disc": "Engenharia de Software",
            "mat": "Sistemas Distribuídos",
            "children": [
              {
                "id": "escalabilidade",
                "label": "Escalabilidade, Disponibilidade e Tolerância a Falhas",
                "type": "subject",
                "disc": "Engenharia de Software",
                "mat": "Escalabilidade, Disponibilidade e Tolerância a Falhas",
                "children": []
              }
            ]
          }
        ]
      },
      {
        "id": "programacao",
        "label": "Programação e Desenvolvimento de Software",
        "type": "subject",
        "disc": "Engenharia de Software",
        "mat": "Programação e Desenvolvimento de Software",
        "children": [
          {
            "id": "prog-assinc",
            "label": "Programação Assíncrona",
            "type": "subject",
            "disc": "Engenharia de Software",
            "mat": "Programação Assíncrona",
            "children": []
          },
          {
            "id": "python",
            "label": "Python",
            "type": "subject",
            "disc": "Engenharia de Software",
            "mat": "Python",
            "children": []
          },
          {
            "id": "java",
            "label": "Java",
            "type": "subject",
            "disc": "Engenharia de Software",
            "mat": "Java",
            "children": []
          },
          {
            "id": "padroes-proj",
            "label": "Padrões de Projeto",
            "type": "subject",
            "disc": "Engenharia de Software",
            "mat": "Padrões de Projeto",
            "children": []
          }
        ]
      },
      {
        "id": "testes",
        "label": "Testes de Software",
        "type": "subject",
        "disc": "Engenharia de Software",
        "mat": "Testes de Software",
        "children": [
          {
            "id": "tdd-bdd",
            "label": "TDD e BDD",
            "type": "subject",
            "disc": "Engenharia de Software",
            "mat": "TDD e BDD",
            "children": []
          }
        ]
      },
      {
        "id": "devops",
        "label": "DevOps e DevSecOps",
        "type": "subject",
        "disc": "Engenharia de Software",
        "mat": "DevOps e DevSecOps",
        "children": [
          {
            "id": "cicd",
            "label": "CI/CD",
            "type": "subject",
            "disc": "Engenharia de Software",
            "mat": "CI/CD",
            "children": []
          },
          {
            "id": "git",
            "label": "Controle de Versão e Git",
            "type": "subject",
            "disc": "Engenharia de Software",
            "mat": "Controle de Versão e Git",
            "children": []
          }
        ]
      },
      {
        "id": "ux-ui",
        "label": "UX/UI",
        "type": "subject",
        "disc": "Engenharia de Software",
        "mat": "UX/UI",
        "children": []
      },
      {
        "id": "dlt",
        "label": "Tecnologias Emergentes e DLT",
        "type": "subject",
        "disc": "Engenharia de Software",
        "mat": "Tecnologias Emergentes e DLT",
        "children": []
      }
    ]
  },
  {
    "id": "infra",
    "label": "Infraestrutura em TI",
    "type": "discipline",
    "disc": "Infraestrutura em TI",
    "icon": "🖥️",
    "children": [
      {
        "id": "fund-redes",
        "label": "Fundamentos de Redes",
        "type": "subject",
        "disc": "Infraestrutura em TI",
        "mat": "Fundamentos de Redes",
        "children": [
          {
            "id": "protocolos",
            "label": "Protocolos de Comunicação",
            "type": "subject",
            "disc": "Infraestrutura em TI",
            "mat": "Protocolos de Comunicação",
            "children": []
          },
          {
            "id": "serv-rede",
            "label": "Serviços de Rede",
            "type": "subject",
            "disc": "Infraestrutura em TI",
            "mat": "Serviços de Rede",
            "children": []
          }
        ]
      },
      {
        "id": "so",
        "label": "Sistemas Operacionais",
        "type": "subject",
        "disc": "Infraestrutura em TI",
        "mat": "Sistemas Operacionais",
        "children": [
          {
            "id": "windows-server",
            "label": "Windows Server",
            "type": "subject",
            "disc": "Infraestrutura em TI",
            "mat": "Windows Server",
            "children": []
          },
          {
            "id": "linux",
            "label": "Linux",
            "type": "subject",
            "disc": "Infraestrutura em TI",
            "mat": "Linux",
            "children": []
          }
        ]
      },
      {
        "id": "ldap-ad",
        "label": "Diretórios, LDAP e Active Directory",
        "type": "subject",
        "disc": "Infraestrutura em TI",
        "mat": "Diretórios, LDAP e Active Directory",
        "children": [
          {
            "id": "serv-identidade",
            "label": "Autenticação e Serviços de Identidade",
            "type": "subject",
            "disc": "Infraestrutura em TI",
            "mat": "Autenticação e Serviços de Identidade",
            "children": []
          }
        ]
      },
      {
        "id": "virtualizacao",
        "label": "Virtualização",
        "type": "subject",
        "disc": "Infraestrutura em TI",
        "mat": "Virtualização",
        "children": [
          {
            "id": "containers",
            "label": "Containers e Docker",
            "type": "subject",
            "disc": "Infraestrutura em TI",
            "mat": "Containers e Docker",
            "children": [
              {
                "id": "k8s",
                "label": "Kubernetes e Orquestração",
                "type": "subject",
                "disc": "Infraestrutura em TI",
                "mat": "Kubernetes e Orquestração",
                "children": []
              }
            ]
          }
        ]
      },
      {
        "id": "nuvem",
        "label": "Computação em Nuvem",
        "type": "subject",
        "disc": "Infraestrutura em TI",
        "mat": "Computação em Nuvem",
        "children": [
          {
            "id": "iaas-paas-saas",
            "label": "IaaS, PaaS e SaaS",
            "type": "subject",
            "disc": "Infraestrutura em TI",
            "mat": "IaaS, PaaS e SaaS",
            "children": []
          }
        ]
      },
      {
        "id": "iac",
        "label": "Infrastructure as Code",
        "type": "subject",
        "disc": "Infraestrutura em TI",
        "mat": "Infrastructure as Code",
        "children": [
          {
            "id": "automacao-infra",
            "label": "Automação de Infraestrutura",
            "type": "subject",
            "disc": "Infraestrutura em TI",
            "mat": "Automação de Infraestrutura",
            "children": []
          },
          {
            "id": "ferramentas-infra",
            "label": "Ferramentas de Infraestrutura e Automação",
            "type": "subject",
            "disc": "Infraestrutura em TI",
            "mat": "Ferramentas de Infraestrutura e Automação",
            "children": []
          }
        ]
      },
      {
        "id": "observabilidade",
        "label": "Monitoramento e Observabilidade",
        "type": "subject",
        "disc": "Infraestrutura em TI",
        "mat": "Monitoramento e Observabilidade",
        "children": [
          {
            "id": "logging-apm",
            "label": "Logging e APM",
            "type": "subject",
            "disc": "Infraestrutura em TI",
            "mat": "Logging e APM",
            "children": []
          }
        ]
      },
      {
        "id": "alta-disp",
        "label": "Alta Disponibilidade e Tolerância a Falhas",
        "type": "subject",
        "disc": "Infraestrutura em TI",
        "mat": "Alta Disponibilidade e Tolerância a Falhas",
        "children": [
          {
            "id": "continuidade",
            "label": "Continuidade de Operações",
            "type": "subject",
            "disc": "Infraestrutura em TI",
            "mat": "Continuidade de Operações",
            "children": []
          }
        ]
      }
    ]
  },
  {
    "id": "bd",
    "label": "Bancos de Dados",
    "type": "discipline",
    "disc": "Bancos de Dados",
    "icon": "🗄️",
    "children": [
      {
        "id": "fund-bd",
        "label": "Fundamentos de Banco de Dados",
        "type": "subject",
        "disc": "Bancos de Dados",
        "mat": "Fundamentos de Banco de Dados",
        "children": [
          {
            "id": "modelagem-rel",
            "label": "Modelagem Relacional",
            "type": "subject",
            "disc": "Bancos de Dados",
            "mat": "Modelagem Relacional",
            "children": []
          },
          {
            "id": "sql",
            "label": "SQL",
            "type": "subject",
            "disc": "Bancos de Dados",
            "mat": "SQL",
            "children": []
          },
          {
            "id": "sgbd-rel",
            "label": "SGBDs Relacionais",
            "type": "subject",
            "disc": "Bancos de Dados",
            "mat": "SGBDs Relacionais",
            "children": []
          }
        ]
      },
      {
        "id": "nosql",
        "label": "Bancos NoSQL",
        "type": "subject",
        "disc": "Bancos de Dados",
        "mat": "Bancos NoSQL",
        "children": []
      },
      {
        "id": "modelagem-multi",
        "label": "Modelagem Multidimensional",
        "type": "subject",
        "disc": "Bancos de Dados",
        "mat": "Modelagem Multidimensional",
        "children": [
          {
            "id": "dw",
            "label": "Data Warehouse e Data Mart",
            "type": "subject",
            "disc": "Bancos de Dados",
            "mat": "Data Warehouse e Data Mart",
            "children": []
          }
        ]
      },
      {
        "id": "data-lake",
        "label": "Data Lake",
        "type": "subject",
        "disc": "Bancos de Dados",
        "mat": "Data Lake",
        "children": [
          {
            "id": "data-mesh",
            "label": "Data Mesh",
            "type": "subject",
            "disc": "Bancos de Dados",
            "mat": "Data Mesh",
            "children": []
          }
        ]
      }
    ]
  },
  {
    "id": "gestao-ti",
    "label": "Gestão em TI",
    "type": "discipline",
    "disc": "Gestão em TI",
    "icon": "📋",
    "children": [
      {
        "id": "gestao-agil",
        "label": "Gestão Ágil",
        "type": "subject",
        "disc": "Gestão em TI",
        "mat": "Gestão Ágil",
        "children": [
          {
            "id": "scrum",
            "label": "Scrum",
            "type": "subject",
            "disc": "Gestão em TI",
            "mat": "Scrum",
            "children": []
          },
          {
            "id": "kanban",
            "label": "Kanban",
            "type": "subject",
            "disc": "Gestão em TI",
            "mat": "Kanban",
            "children": []
          }
        ]
      },
      {
        "id": "gov-dados",
        "label": "Governança de Dados",
        "type": "subject",
        "disc": "Gestão em TI",
        "mat": "Governança de Dados",
        "children": []
      },
      {
        "id": "itil4",
        "label": "ITIL 4",
        "type": "subject",
        "disc": "Gestão em TI",
        "mat": "ITIL 4",
        "children": []
      }
    ]
  }
]
$$::jsonb, 2);

COMMIT;
