// StudyBI · content script (QConcursos e Gran Questões)
// No Gran, gran.js roda depois deste arquivo no mesmo contexto e reaproveita
// as funções daqui (config, registro, modal de erro, widget, toast).
const SITE = /(^|\.)grancursosonline\.com\.br$/.test(location.hostname) ? 'gran' : 'qc';
const SITE_NAME = SITE === 'gran' ? 'Gran Questões' : 'QConcursos';
console.log('[StudyBI] extensão ativa em', location.href);
// Detecta respostas e envia para o Supabase do StudyBI

// Dia de estudo: vira às 4h da manhã (igual ao app). Questões feitas de
// madrugada contam para o dia anterior.
const STUDY_DAY_START_HOUR = 4;
function studyDay() {
  const d = new Date(Date.now() - STUDY_DAY_START_HOUR * 3600000);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

const SESSION_KEY = 'studybi_logged';
const logged = new Set(JSON.parse(sessionStorage.getItem(SESSION_KEY) || '[]'));

function persistLogged() {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify([...logged]));
}

// ── Disciplinas da árvore de habilidades (SEFAZ DF — Temporada 3) ─────────────
// A árvore casa a sessão por disciplina+matéria EXATA (só acento e caixa são
// ignorados), então "Banco de dados" do breadcrumb do QConcursos não alimenta
// "Bancos de Dados". Este mapa traduz a taxonomia do QC para os nomes de
// src/lib/skillTreeSefaz.ts. Só é usado quando o ⚙️ da extensão não define disciplina.

const TREE_DISCS = [
  'Fonética', 'Morfologia', 'Sintaxe', 'Estilística', 'Interpretação de Texto',
  'Direito Constitucional', 'Direito Administrativo', 'Direito Civil', 'Direito Penal',
  'Direito Empresarial', 'Bancos de Dados', 'Ciência de Dados', 'Engenharia de Software',
  'Segurança da Informação', 'Direito Financeiro', 'Microeconomia', 'Macroeconomia',
  'Raciocínio Lógico', 'Matemática Financeira', 'Estatística', 'Direito Tributário',
  'Legislação Tributária do DF', 'Contabilidade Geral',
];

const DISC_ALIASES = {
  'banco de dados': 'Bancos de Dados',
  'raciocinio logico e matematico': 'Raciocínio Lógico',
  'raciocinio logico-matematico': 'Raciocínio Lógico',
  'logica': 'Raciocínio Lógico',
  'probabilidade e estatistica': 'Estatística',
  'economia': 'Microeconomia',
  'governanca de ti': 'Segurança da Informação',
  'programacao': 'Engenharia de Software',
  'arquitetura de software': 'Engenharia de Software',
  'direito empresarial (comercial)': 'Direito Empresarial',
  'direito comercial': 'Direito Empresarial',
  'administracao financeira e orcamentaria': 'Direito Financeiro',
  'afo': 'Direito Financeiro',
  'administracao financeira e orcamentaria - afo': 'Direito Financeiro',
  'financas publicas': 'Direito Financeiro',
  'legislacao tributaria do distrito federal': 'Legislação Tributária do DF',
  'legislacao tributaria estadual': 'Legislação Tributária do DF',
  'legislacao tributaria distrital': 'Legislação Tributária do DF',
  'legislacao estadual': 'Legislação Tributária do DF',
  'legislacao do distrito federal': 'Legislação Tributária do DF',
  'contabilidade': 'Contabilidade Geral',
};

// Português: no QC é uma disciplina só; na árvore (estrutura da T1) se divide em
// 5. O ramo é escolhido pela matéria do breadcrumb.
const PT_DISCS = {
  'Fonética': ['Fonologia', 'Ortografia', 'Acentuação'],
  'Morfologia': ['Estrutura das Palavras', 'Classes Morfológicas', 'Substantivo', 'Adjetivo', 'Verbo', 'Tempos e Modos Verbais', 'Artigo', 'Pronome', 'Colocação Pronominal', 'Advérbio', 'Preposição', 'Conjunção', 'Numeral', 'Interjeição'],
  'Sintaxe': ['Termos da Oração', 'Coordenação', 'Subordinação', 'Período Composto', 'Concordância Verbal', 'Concordância Nominal', 'Regência Verbal', 'Regência Nominal', 'Crase', 'Pontuação'],
  'Estilística': ['Semântica', 'Sinônimos', 'Significação das Palavras', 'Figuras de Linguagem', 'Conectivos', 'Troca de Conectivos', 'Conectores de Coesão', 'Mecanismos de Coesão', 'Referenciação e Substituição'],
  'Interpretação de Texto': ['Interpretação de Texto', 'Tipologia Textual', 'Gêneros Textuais', 'Reescrita de Gêneros', 'Coesão e Coerência', 'Reescrita e Equivalência', 'Substituição e Reorganização', 'Redação Oficial', 'Manual de Redação da Presidência'],
};
const PT_ALIASES = ['portugues', 'lingua portuguesa'];

function normDisc(s) {
  return (s || '').toLowerCase().trim().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

// Devolve o nome canônico da disciplina, ou o original se não houver tradução.
function canonDisc(disc) {
  const key = normDisc(disc);
  const exact = TREE_DISCS.find(d => normDisc(d) === key);
  if (exact) return exact;
  return DISC_ALIASES[key] || disc;
}

// Português → ramo pela matéria: igual, ou a matéria do QC contém o nome da
// árvore (ex.: "Acentuação Gráfica: Proparoxítonas…" → Acentuação). Fica com a
// correspondência mais longa para não confundir "Verbo" com "Regência Verbal".
function canonPortugues(mat) {
  const m = normDisc(mat);
  let best = null;
  for (const [disc, mats] of Object.entries(PT_DISCS)) {
    for (const tm of mats) {
      const t = normDisc(tm);
      if (m === t) return { disc, mat: tm };
      if (m.includes(t) && (!best || t.length > normDisc(best.mat).length)) best = { disc, mat: tm };
    }
  }
  if (best) return best;
  // Matéria genérica do QC ("Regência") → primeiro nó que começa com ela.
  for (const [disc, mats] of Object.entries(PT_DISCS)) {
    const tm = mats.find(x => m.length >= 4 && normDisc(x).startsWith(m));
    if (tm) return { disc, mat: tm };
  }
  return null;
}

// Disciplina + matéria canônicas para a árvore.
function canonDiscMat(disc, mat) {
  if (PT_ALIASES.includes(normDisc(disc))) {
    const pt = canonPortugues(mat);
    if (pt) return pt;
  }
  return { disc: canonDisc(disc), mat };
}

function isOffTree(disc) {
  return !TREE_DISCS.some(d => normDisc(d) === normDisc(disc));
}

async function getConfig() {
  let d = await new Promise(resolve =>
    chrome.storage.local.get(['supabaseUrl', 'anonKey', 'accessToken', 'refreshToken', 'disc', 'mat'], resolve)
  );

  // Tenta renovar o token se estiver expirado
  if (d.accessToken && d.refreshToken && isTokenExpired(d.accessToken)) {
    try {
      const res = await fetch(`${d.supabaseUrl}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: { 'apikey': d.anonKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: d.refreshToken })
      });
      const json = await res.json();
      if (json.access_token) {
        await chrome.storage.local.set({ accessToken: json.access_token, refreshToken: json.refresh_token });
        d.accessToken = json.access_token;
        d.refreshToken = json.refresh_token;
      }
    } catch {}
  }

  return d;
}

function isTokenExpired(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.exp * 1000 < Date.now() + 30000; // 30s de margem
  } catch { return true; }
}

function getUserIdFromToken(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.sub;
  } catch {
    return null;
  }
}

// ── Saúde da extensão ─────────────────────────────────────────────────────────
// Avisa o app que a extensão está viva, em qual versão, e quando registrou ou
// falhou pela última vez (tabela extension_heartbeats). Só preenche as colunas
// enviadas: o upsert com merge-duplicates mantém as demais. Nunca bloqueia.
async function heartbeat(patch, cfg) {
  try {
    const config = cfg || await getConfig();
    if (!config.accessToken || !config.supabaseUrl) return;
    const userId = getUserIdFromToken(config.accessToken);
    if (!userId) return;
    await fetch(`${config.supabaseUrl}/rest/v1/extension_heartbeats?on_conflict=user_id`, {
      method: 'POST',
      headers: {
        'apikey': config.anonKey,
        'Authorization': `Bearer ${config.accessToken}`,
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify({
        user_id:      userId,
        version:      chrome.runtime.getManifest().version,
        last_seen_at: new Date().toISOString(),
        ...patch
      })
    });
  } catch {}
}

async function logQuestao(data, config) {
  const date = studyDay();
  const body = {
    id:         `${SITE}_q_${data.questionId}_${Date.now()}`,
    user_id:    getUserIdFromToken(config.accessToken),
    ts:         Date.now(),
    date,
    disc:       config.disc || canonDisc(data.disc),
    mat:        config.mat  || data.mat,
    banca:      data.banca  || 'Não informada',
    enunciado:  data.questionText || null,
    correto:    Boolean(data.correct),
    error_type: data.errorType || null,
    tema:       data.tema || null,
  };
  // Fire-and-forget — não bloqueia o fluxo principal
  fetch(`${config.supabaseUrl}/rest/v1/questoes`, {
    method: 'POST',
    headers: {
      'apikey': config.anonKey,
      'Authorization': `Bearer ${config.accessToken}`,
      'Content-Type': 'application/json',
      'Prefer': 'return=minimal'
    },
    body: JSON.stringify(body)
  }).catch(() => {});
}

async function logQuestion(data) {
  const config = await getConfig();
  if (!config.accessToken || !config.supabaseUrl) {
    showToast('⚠️ StudyBI: faça login na extensão', '#f59e0b');
    return;
  }

  const date = studyDay();
  const id = `${SITE}_${data.questionId}_${Date.now()}`;

  const body = {
    id,
    user_id: getUserIdFromToken(config.accessToken),
    ts: Date.now(),
    date,
    disc: config.disc || canonDisc(data.disc),
    mat: config.mat || data.mat,
    total: 1,
    correct: data.correct ? 1 : 0,
    banca: data.banca,
    source: SITE_NAME
  };
  if (data.errorType) body.error_type = data.errorType;
  if (data.tema)      body.tema       = data.tema;

  let res;
  try {
    res = await fetch(`${config.supabaseUrl}/rest/v1/sessions`, {
      method: 'POST',
      headers: {
        'apikey': config.anonKey,
        'Authorization': `Bearer ${config.accessToken}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal'
      },
      body: JSON.stringify(body)
    });
  } catch (e) {
    console.log('[StudyBI] Falha de rede:', e);
    showToast('⚠️ Falha de rede ao registrar. Tente de novo.', '#ef4444');
    heartbeat({ last_error_at: new Date().toISOString(), last_error: `rede: ${String(e && e.message || e).slice(0, 160)}` }, config);
    return;
  }

  if (res.ok) {
    heartbeat({ last_ok_at: new Date().toISOString() }, config);
    // Só marca como registrada após sucesso
    logged.add(data.questionId);
    persistLogged();
    updateSessionStats(data.correct);
    logQuestao(data, config);

    chrome.storage.local.get(['todayDate', 'todayCount'], d => {
      const today = studyDay();
      const count = d.todayDate === today ? (d.todayCount || 0) + 1 : 1;
      chrome.storage.local.set({ todayDate: today, todayCount: count });
    });

    showToast(data.correct ? '✅ Acerto registrado!' : '❌ Erro registrado!');

    // Avisa quando a disciplina não existe na árvore: a sessão é gravada e
    // aparece no Histórico, mas não alimenta nenhum nó. O toast é slot único,
    // então este aviso substitui o de sucesso — é a informação mais útil.
    if (isOffTree(body.disc)) {
      showToast(`⚠️ "${body.disc}" fora da árvore — registrada, mas não conta`, '#f59e0b');
    }
  } else {
    const errText = await res.text().catch(() => '');
    console.log('[StudyBI] Erro API:', res.status, errText);
    heartbeat({ last_error_at: new Date().toISOString(), last_error: `HTTP ${res.status}: ${errText.slice(0, 160)}` }, config);
    showToast('⚠️ Falha ao registrar. Reconecte na extensão.', '#ef4444');
  }
}

// ── Encontra o bloco da questão subindo na árvore DOM ──
// Número da questão no QC: "Q743", "Q4503263"... Questões antigas têm poucos
// dígitos, então aceita qualquer tamanho quando o número está sozinho na linha
// (cabeçalho da questão); no meio do texto exige 5+ dígitos para não confundir.
const QID_LINE = /^\s*(Q\d+)\s*$/gm;
const QID_INLINE = /Q\d{5,}/g;
function questionIds(text) {
  const ids = [...(text || '').matchAll(QID_LINE)].map(m => m[1]);
  return ids.length ? ids : ((text || '').match(QID_INLINE) || []);
}

function findQuestionBlock(el) {
  let node = el;
  for (let i = 0; i < 15; i++) {
    if (!node || !node.parentElement) break;
    node = node.parentElement;
    const text = node.innerText || '';
    if (!(text.includes('Banca:') || text.includes('Ano:'))) continue;
    // Retorna o menor container que tenha exatamente 1 Q-número (questão específica)
    if (questionIds(text).length === 1) return node;
  }
  return null;
}

// ── Normaliza texto extraído do DOM (remove quebras excessivas, espaços redundantes) ──
function normalizeExtracted(text) {
  return text
    .replace(/[ \t]+/g, ' ')        // colapsa espaços/tabs múltiplos em um
    .replace(/^ /gm, '')             // remove espaço inicial de cada linha
    .replace(/\n{3,}/g, '\n\n')      // máximo 2 quebras consecutivas
    .trim();
}

// ── Extrai o enunciado da questão ──
function extractQuestionText(block) {
  const selectors = [
    '[class*="statement"]', '[class*="enunciado"]',
    '[class*="question-text"]', '[class*="question__text"]',
    '[class*="q-text"]', '[class*="q_text"]'
  ];
  for (const sel of selectors) {
    const el = block.querySelector(sel);
    if (el) {
      const t = normalizeExtracted(el.innerText);
      if (t.length > 20) return t;
    }
  }

  const fullText = block.innerText || '';

  // Para antes do resultado (Responder, Você errou, Parabéns, etc.)
  const stopIdx = fullText.search(/\n[Rr]esponder\b|\n[Vv]ocê (errou|acertou)|\n[Rr]esolvi (certo|errado)|\n[Ff]icou com dúvidas|\n[Pp]arab[eé]ns|\n[Cc]ompare seu desempenho|\n[Aa]prenda mais/);
  const cleanText = stopIdx > 0 ? fullText.slice(0, stopIdx) : fullText;

  const altIdx = cleanText.search(/\n[Aa]lternativas\n/);
  const beforeAlts = altIdx > 0 ? cleanText.slice(0, altIdx) : cleanText;

  // Extrai enunciado (antes das alternativas)
  const metaPattern = /^Q\d+$|^Banca:|^Ano:|^Disciplina:|^Órgão:|^Prova:|^\d+$/;
  const lines = beforeAlts.split('\n')
    .map(l => l.trim())
    .filter(l => l.length > 0 && !metaPattern.test(l));

  let start = 0;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const isBreadcrumb = /:\s*\w/.test(l) && (l.match(/,/g)||[]).length >= 2 && l.length < 100;
    const isQuestion   = l.length > 60 || /[.!?"]/.test(l);
    if (!isBreadcrumb && isQuestion) { start = i; break; }
  }
  const enunciado = normalizeExtracted(lines.slice(start).join('\n'));
  if (!enunciado) return '';

  // Extrai alternativas (entre "Alternativas" e "Responder"/"Você errou"/"Você acertou")
  const afterAlts = altIdx > 0 ? fullText.slice(altIdx) : '';
  const stopMatch = afterAlts.search(/\n[Rr]esponder\b|\n[Vv]ocê (errou|acertou)|\n[Ff]icou com dúvidas|\n[Pp]arab[eé]ns|\n[Cc]ompare seu desempenho|\n[Aa]prenda mais/);
  const altsBlock = stopMatch > 0 ? afterAlts.slice(0, stopMatch) : afterAlts;

  // Formata alternativas: converte "\nA\ntexto\n" → "A) texto"
  const altsText = normalizeExtracted(
    altsBlock
      .replace(/\n([A-E])\n([^\n]+)/g, '\n\n$1) $2')
      .replace(/\n[Aa]lternativas\n?/, '')
  );

  return altsText ? `${enunciado}\n\n${altsText}` : enunciado;
}

// ── Extrai a alternativa correta ──
function extractCorrectAnswer(block, selectedLetter, isCorrect) {
  const text = block.innerText || '';

  // Helper: dado uma letra, tenta extrair o texto completo da alternativa
  function findAnswerText(letter) {
    if (!letter || !/^[A-E]$/.test(letter)) return null;
    const optNewline = text.match(new RegExp(`\\n${letter}\\n([^\\n]{5,})`));
    if (optNewline) return `${letter}) ${optNewline[1].trim()}`;
    const optParen = text.match(new RegExp(`${letter}\\)\\s*([^\\n]{5,})`));
    if (optParen) return `${letter}) ${optParen[1].trim()}`;
    return null;
  }

  // Só usa a letra selecionada como gabarito se o usuário acertou
  if (isCorrect) {
    const fromSelected = findAnswerText(selectedLetter);
    if (fromSelected) return fromSelected;
  }

  // "Você errou! Resposta: B" ou "Resposta: B"
  const respostaMatch = text.match(/[Rr]esposta:\s*([A-E])\b/);
  if (respostaMatch) {
    return findAnswerText(respostaMatch[1]) || `Gabarito: ${respostaMatch[1]}`;
  }

  // "Gabarito: X"
  const gabMatch = text.match(/[Gg]abarito[^:]*:\s*([A-E])\b/);
  if (gabMatch) {
    return findAnswerText(gabMatch[1]) || `Gabarito: ${gabMatch[1]}`;
  }

  // Elemento com classe de correto — ignora elementos de parabéns/feedback
  const correctSelectors = [
    '[class*="correct"]:not([class*="incorrect"])',
    '[class*="gabarito"]', '[class*="right-answer"]',
    '[class*="answer--correct"]', '[class*="acerto"]'
  ];
  for (const sel of correctSelectors) {
    const el = block.querySelector(sel);
    if (el) {
      const t = el.innerText.trim();
      // Pula mensagens de parabéns que podem ter "correct" na classe CSS
      if (/parab[eé]ns|você acertou|acertou[.!]/i.test(t)) continue;
      if (t.length > 1 && t.length < 400) return t;
    }
  }

  // Último recurso: se temos a letra, retorna só ela
  if (selectedLetter && /^[A-E]$/.test(selectedLetter)) {
    return `Gabarito: ${selectedLetter}`;
  }

  return '';
}

// ── Parseia todos os dados do bloco ──
function parseQuestionBlock(block, selectedLetter, isCorrect) {
  const text = block.innerText || '';

  const questionId = questionIds(text)[0];
  if (!questionId) return null;

  let disc = 'Não informada';
  let mat = 'Não informada';

  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  for (const line of lines) {
    if (line.startsWith(questionId) || line.includes(questionId + ' ') || line.includes(questionId + '\t')) {
      const breadcrumb = line.replace(questionId, '').trim();
      const parts = breadcrumb.split(/\s*[>›»]\s*/).map(p => p.trim()).filter(Boolean);
      if (parts[0]) disc = parts[0];
      if (parts[1]) mat = parts[1];
      break;
    }
  }

  if (disc === 'Não informada') {
    const allEls = block.querySelectorAll('*');
    for (const el of allEls) {
      if (el.children.length <= 3) {
        const t = el.innerText || el.textContent || '';
        if (t.includes(questionId)) {
          const breadcrumb = t.replace(questionId, '').trim();
          const parts = breadcrumb.split(/\s*[>›»]\s*/).map(p => p.trim()).filter(Boolean);
          if (parts[0] && !parts[0].match(/^\d+$/)) {
            disc = parts[0];
            if (parts[1]) mat = parts[1];
            break;
          }
        }
      }
    }
  }

  let banca = 'Não informada';
  // Corta antes do próximo campo ("Banca: FCCÓrgão: ..." quando o texto vem colado)
  const bancaMatch = text.match(/Banca:\s*(.+?)(?=\s*(?:Órgão|Orgão|Prova|Ano|Nível|Modalidade)\s*:|\n|$)/);
  if (bancaMatch) banca = bancaMatch[1].trim();

  const questionText = extractQuestionText(block);
  const correctAnswer = extractCorrectAnswer(block, selectedLetter, isCorrect);

  const canon = canonDiscMat(disc, mat);
  return { questionId, disc: canon.disc, mat: canon.mat, banca, questionText, correctAnswer };
}

// ── Modal "Por que você errou?" ────────────────────────────────────────────────
const ERROR_TYPES = [
  { value: 'nao_sabia',     label: 'Não sabia',     desc: 'Conteúdo desconhecido',         color: '#ef4444' },
  { value: 'interpretacao', label: 'Interpretação',  desc: 'Sabia, mas não soube resolver', color: '#22d3ee' },
  { value: 'distracao',     label: 'Distração',     desc: 'Li errado ou me enganei',       color: '#f59e0b' },
  { value: 'pegadinha',     label: 'Pegadinha',     desc: 'A banca induziu ao erro',       color: '#a78bfa' },
  { value: 'tempo',         label: 'Tempo',         desc: 'Não tive tempo suficiente',     color: '#7878a0' },
];

function showErrorModal(onSelect) {
  const existing = document.getElementById('sbi-error-modal');
  if (existing) existing.remove();

  const modal = document.createElement('div');
  modal.id = 'sbi-error-modal';

  modal.innerHTML = `
    <style>
      #sbi-error-modal { all: initial; }
      #sbi-error-modal * { box-sizing: border-box; font-family: Inter, system-ui, sans-serif; }
      @keyframes sbi-modal-in {
        0%  { opacity:0; transform:translate(-50%,-50%) scale(.92); }
        100%{ opacity:1; transform:translate(-50%,-50%) scale(1); }
      }
      #sbi-modal-box {
        position:fixed; top:50%; left:50%; transform:translate(-50%,-50%);
        z-index:2147483647;
        background:#0f0f1d; border:1px solid #28283f; border-radius:14px;
        padding:20px 22px; width:300px;
        box-shadow:0 8px 40px rgba(0,0,0,.85);
        animation:sbi-modal-in .22s ease;
      }
      #sbi-modal-backdrop {
        position:fixed; inset:0; z-index:2147483646;
        background:rgba(0,0,0,.55);
      }
      .sbi-m-title { font-size:13px; font-weight:800; color:#eeeeff; margin-bottom:4px; }
      .sbi-m-sub   { font-size:11px; color:#7878a0; margin-bottom:12px; }
      .sbi-m-grid  { display:grid; grid-template-columns:1fr; gap:6px; margin-bottom:12px; }
      .sbi-m-btn {
        background:#17172a; border:1px solid #28283f; border-radius:8px;
        padding:8px 10px; cursor:pointer; text-align:left;
        transition:border-color .15s, background .15s;
        display:flex; align-items:center; gap:8px;
      }
      .sbi-m-btn:hover { background:#1e1e33; }
      .sbi-m-btn.sbi-selected { background:#1a1a2e; }
      .sbi-m-btn-label { font-size:12px; font-weight:700; color:#eeeeff; min-width:90px; }
      .sbi-m-btn-desc  { font-size:10px; color:#7878a0; }
      .sbi-m-tema-label { font-size:10px; color:#7878a0; text-transform:uppercase; letter-spacing:.05em; margin-bottom:5px; }
      .sbi-m-tema-input {
        width:100%; background:#17172a; border:1px solid #28283f; border-radius:7px;
        color:#eeeeff; padding:7px 10px; font-size:12px; font-family:inherit;
        outline:none; margin-bottom:12px; transition:border-color .15s;
      }
      .sbi-m-tema-input:focus { border-color:#7c3aed; }
      .sbi-m-actions { display:flex; gap:8px; }
      .sbi-m-skip {
        flex:1; padding:7px; background:none; border:1px solid #28283f;
        border-radius:7px; color:#7878a0; font-size:11px; font-family:inherit;
        cursor:pointer; transition:border-color .15s, color .15s;
      }
      .sbi-m-skip:hover { border-color:#7878a0; color:#c4c4e0; }
      .sbi-m-confirm {
        flex:1; padding:7px; background:#28283f; border:1px solid #3a3a5a;
        border-radius:7px; color:#7878a0; font-size:11px; font-weight:700;
        font-family:inherit; cursor:not-allowed; transition:all .15s;
      }
      .sbi-m-confirm.sbi-ready {
        background:linear-gradient(135deg,#7c3aed,#0891b2);
        border-color:transparent; color:#fff; cursor:pointer;
      }
      .sbi-m-confirm.sbi-ready:hover { opacity:.9; }
    </style>
    <div id="sbi-modal-backdrop"></div>
    <div id="sbi-modal-box">
      <div class="sbi-m-title">❌ Por que você errou?</div>
      <div class="sbi-m-sub">Selecione o motivo e a temática (opcional)</div>
      <div class="sbi-m-grid">
        ${ERROR_TYPES.map(e => `
          <button class="sbi-m-btn" data-value="${e.value}" data-color="${e.color}" style="border-color:${e.color}22;">
            <span class="sbi-m-btn-label" style="color:${e.color}">${e.label}</span>
            <span class="sbi-m-btn-desc">${e.desc}</span>
          </button>
        `).join('')}
      </div>
      <div class="sbi-m-tema-label">Temática <span style="opacity:.5;text-transform:none;letter-spacing:0">(opcional)</span></div>
      <input class="sbi-m-tema-input" id="sbi-m-tema" type="text" placeholder="ex: equivalência, negação, proporcionalidade…" />
      <div class="sbi-m-actions">
        <button class="sbi-m-skip" id="sbi-m-skip-btn">Pular</button>
        <button class="sbi-m-confirm" id="sbi-m-confirm-btn" disabled>Confirmar</button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  let selectedType = null;

  function close(result) {
    modal.remove();
    onSelect(result);
  }

  modal.querySelectorAll('.sbi-m-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      modal.querySelectorAll('.sbi-m-btn').forEach(b => {
        b.classList.remove('sbi-selected');
        b.style.borderColor = b.dataset.color + '22';
      });
      btn.classList.add('sbi-selected');
      btn.style.borderColor = btn.dataset.color + '99';
      selectedType = btn.dataset.value;
      const confirm = modal.querySelector('#sbi-m-confirm-btn');
      confirm.disabled = false;
      confirm.classList.add('sbi-ready');
    });
  });

  modal.querySelector('#sbi-m-confirm-btn').addEventListener('click', () => {
    if (!selectedType) return;
    const tema = modal.querySelector('#sbi-m-tema').value.trim();
    close({ errorType: selectedType, tema: tema || null });
  });

  modal.querySelector('#sbi-m-skip-btn').addEventListener('click', () => close({ errorType: null, tema: null }));
  modal.querySelector('#sbi-modal-backdrop').addEventListener('click', () => close({ errorType: null, tema: null }));

  // Enter no campo de tema confirma se já selecionou tipo
  modal.querySelector('#sbi-m-tema').addEventListener('keydown', e => {
    if (e.key === 'Enter' && selectedType) {
      const tema = modal.querySelector('#sbi-m-tema').value.trim();
      close({ errorType: selectedType, tema: tema || null });
    }
  });
}

// ── Detecta resultado (acerto/erro) a partir do texto do bloco ──
// Confia APENAS nas mensagens de correção automática do QConcursos
// ("Você errou!" / "Você acertou!"). NÃO usa "Resolvi certo/errado"
// (são rótulos dos botões de auto-avaliação, presentes em qualquer estado
// → causavam falsos acertos) nem "Resposta correta" (badge da alternativa).
// O erro tem prioridade na checagem.
function detectResult(text) {
  const t = text || '';
  // Erro tem prioridade. Cobre dois formatos do QConcursos:
  //  • múltipla escolha: "Você errou! Resposta: B"
  //  • certo/errado (ex. Quadrix): "Incorreta. Gabarito oficial da banca: Certo"
  //  • elite.qconcursos.com: "Incorreto. Gabarito oficial da banca: B" (masculino)
  // O gatilho de certo/errado é ancorado na frase "(in)correta ... gabarito
  // oficial" — usar só a palavra "incorreta" dava falso erro, pois ela também
  // aparece em comentários ("a alternativa X está incorreta") de múltipla escolha.
  if (/você\s+errou/i.test(t))                                return { isCorrect: false, isWrong: true };
  if (/incorret[ao][.\s]*gabarito\s+oficial/i.test(t))       return { isCorrect: false, isWrong: true };
  if (/você\s+acertou/i.test(t))                              return { isCorrect: true,  isWrong: false };
  if (/(?:^|[^n])corret[ao][.\s]*gabarito\s+oficial/i.test(t)) return { isCorrect: true, isWrong: false };
  return { isCorrect: false, isWrong: false };
}

// ── Processa resultado a partir de um bloco já identificado ──
function processBlock(block, isCorrect, selectedLetter) {
  const data = parseQuestionBlock(block, selectedLetter, isCorrect);
  if (!data) {
    showToast('⚠️ StudyBI: não foi possível identificar a questão no DOM', '#ef4444');
    return;
  }
  if (logged.has(data.questionId)) { showToast('📌 Questão já registrada no StudyBI!', '#7878a0'); return; }
  // As duas estratégias (clique em Responder e observador) podem disparar juntas:
  // marca a questão como "em andamento" na hora, antes do salvamento terminar.
  if (pending.has(data.questionId)) return;
  pending.add(data.questionId);
  const done = () => pending.delete(data.questionId);

  if (!isCorrect) {
    showErrorModal(({ errorType, tema }) => {
      logQuestion({ ...data, correct: false, errorType: errorType || null, tema: tema || null }).finally(done);
    });
  } else {
    logQuestion({ ...data, correct: true }).finally(done);
  }
}

// Questões sendo registradas agora (evita salvar a mesma questão duas vezes).
const pending = new Set();

// ── Rastreia a alternativa selecionada ──
let selectedOption = '';
document.addEventListener('click', (e) => {
  const el = e.target;
  // Captura clique em alternativa (input radio ou label com letra A-E)
  if (el.tagName === 'INPUT' && el.type === 'radio') {
    selectedOption = (el.value || '').trim().toUpperCase();
  } else {
    const t = (el.innerText || el.textContent || '').trim();
    if (/^[A-E]$/.test(t)) selectedOption = t;
  }
}, true);

// ── Estratégia 1: clique no botão "Responder" ──
// (só no QConcursos; no Gran o veredito vem da resposta da API, em gran.js)
if (SITE === 'qc') document.addEventListener('click', (e) => {
  const el = e.target;
  const text = (el.innerText || el.textContent || el.value || '').trim();

  if (!/responder/i.test(text) || text.length > 60) return;

  // Ancora no bloco DESTA questão (a partir do botão clicado).
  const block = findQuestionBlock(el);
  if (!block) {
    // Sem bloco identificado, não arrisca registrar errado — mas avisa.
    console.log('[StudyBI] Responder clicado, mas a questão não foi encontrada em volta do botão.', location.href);
    showToast('⚠️ StudyBI: cliquei em Responder mas não achei a questão nesta página', '#f59e0b');
    return;
  }
  const optionAtClick = selectedOption; // salva opção selecionada no momento

  // Faz polling do PRÓPRIO bloco até o resultado de correção aparecer (~6s).
  // Isso evita capturar o veredito de outra questão da lista (10 por página).
  let tries = 0;
  const maxTries = 20; // 20 × 300ms = 6s
  const iv = setInterval(() => {
    tries++;
    const { isCorrect, isWrong } = detectResult(block.innerText || '');
    if (isCorrect || isWrong) {
      clearInterval(iv);
      processBlock(block, isCorrect, optionAtClick);
    } else if (tries >= maxTries) {
      clearInterval(iv);
      // Sem veredito: o QConcursos não mostrou "Você acertou/errou" (sem login no
      // QC, limite de questões grátis, ou a página mudou). Avisa em vez de falhar calado.
      console.log('[StudyBI] Sem resultado após Responder. Trecho do bloco:', (block.innerText || '').slice(-400));
      showToast('⚠️ StudyBI: o QConcursos não mostrou "Você acertou/errou" — nada registrado', '#f59e0b');
    }
  }, 300);
}, true);

// ── Estratégia 2: MutationObserver como fallback ──
const observer = new MutationObserver(mutations => {
  for (const mutation of mutations) {
    for (const node of mutation.addedNodes) {
      if (node.nodeType !== 1) continue;
      const text = node.innerText || node.textContent || '';
      if (!/você\s+(errou|acertou)|corret[ao][.\s]*gabarito\s+oficial/i.test(text)) continue;

      // Sobe para o bloco e decide o veredito pelo texto DO PRÓPRIO bloco,
      // nunca pelo nó disparador (que pode ser de outra questão).
      const block = findQuestionBlock(node);
      if (!block) continue;
      const { isCorrect, isWrong } = detectResult(block.innerText || '');
      if (!isCorrect && !isWrong) continue;

      const data = parseQuestionBlock(block, '', isCorrect);
      if (!data || logged.has(data.questionId) || pending.has(data.questionId)) continue;
      processBlock(block, isCorrect);
    }
  }
});

if (SITE === 'qc') observer.observe(document.body, { childList: true, subtree: true });

// ── Estatísticas da sessão ────────────────────────────────────────────────────
const sessionStats = { total: 0, correct: 0, streak: 0, bestStreak: 0 };

function updateSessionStats(isCorrect) {
  sessionStats.total++;
  if (isCorrect) {
    sessionStats.correct++;
    sessionStats.streak++;
    if (sessionStats.streak > sessionStats.bestStreak) sessionStats.bestStreak = sessionStats.streak;
  } else {
    sessionStats.streak = 0;
  }
  renderWidget();
  animateWidget(isCorrect);
}

// ── Widget principal ──────────────────────────────────────────────────────────
function getOrCreateWidget() {
  let w = document.getElementById('sbi-widget');
  if (!w) {
    w = document.createElement('div');
    w.id = 'sbi-widget';
    document.body.appendChild(w);
  }
  return w;
}

function renderWidget() {
  const w = getOrCreateWidget();
  const acc = sessionStats.total > 0
    ? Math.round((sessionStats.correct / sessionStats.total) * 100)
    : 0;
  const accColor = acc >= 75 ? '#10b981' : acc >= 50 ? '#f59e0b' : '#ef4444';
  const streakFire = sessionStats.streak >= 3
    ? `🔥`.repeat(Math.min(sessionStats.streak, 5))
    : sessionStats.streak > 0 ? '⚡' : '—';

  w.innerHTML = `
    <style>
      #sbi-widget { all: initial; }
      #sbi-widget * { box-sizing: border-box; font-family: Inter, system-ui, sans-serif; }
      @keyframes sbi-pop { 0%{transform:scale(1)} 40%{transform:scale(1.18)} 100%{transform:scale(1)} }
      @keyframes sbi-shake { 0%,100%{transform:translateX(0)} 20%{transform:translateX(-6px)} 60%{transform:translateX(6px)} }
      @keyframes sbi-glow-green { 0%,100%{box-shadow:0 4px 24px rgba(0,0,0,.7)} 50%{box-shadow:0 0 32px rgba(16,185,129,.55)} }
      @keyframes sbi-glow-red   { 0%,100%{box-shadow:0 4px 24px rgba(0,0,0,.7)} 50%{box-shadow:0 0 32px rgba(239,68,68,.45)} }
      @keyframes sbi-counter    { 0%{transform:translateY(-8px);opacity:0} 100%{transform:translateY(0);opacity:1} }
      #sbi-box {
        position:fixed; bottom:24px; right:24px; z-index:2147483646;
        background:#0f0f1d; border:1px solid #28283f; border-radius:14px;
        padding:14px 16px; width:220px;
        box-shadow:0 4px 24px rgba(0,0,0,.7);
        transition: box-shadow .4s;
      }
      #sbi-box.correct { animation: sbi-glow-green .6s ease; }
      #sbi-box.wrong   { animation: sbi-glow-red   .6s ease; }
      .sbi-header { display:flex; align-items:center; justify-content:space-between; margin-bottom:10px; }
      .sbi-logo { font-size:11px; font-weight:800; color:#a78bfa; letter-spacing:.06em; }
      .sbi-cfg { font-size:14px; cursor:pointer; opacity:.6; transition:opacity .2s; background:none; border:none; padding:0; }
      .sbi-cfg:hover { opacity:1; }
      .sbi-stats { display:grid; grid-template-columns:1fr 1fr 1fr; gap:6px; margin-bottom:10px; }
      .sbi-stat { background:#17172a; border-radius:8px; padding:6px 4px; text-align:center; }
      .sbi-val { font-size:20px; font-weight:900; color:#eeeeff; line-height:1; animation: sbi-counter .25s ease; }
      .sbi-val.pop { animation: sbi-pop .35s ease; }
      .sbi-lbl { font-size:9px; color:#7878a0; text-transform:uppercase; letter-spacing:.05em; margin-top:2px; }
      .sbi-streak { font-size:16px; font-weight:900; line-height:1; animation: sbi-counter .25s ease; }
      .sbi-divider { border:none; border-top:1px solid #1e1e33; margin:0 0 10px; }
      .sbi-cat { font-size:10px; color:#7878a0; margin-bottom:2px; }
      .sbi-cat-val { font-size:11px; color:#c4c4e0; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
      .sbi-edit { margin-top:8px; }
      .sbi-edit input {
        width:100%; background:#0f0f1d; border:1px solid #28283f; color:#eeeeff;
        padding:5px 8px; border-radius:5px; font-size:11px; margin-bottom:5px; outline:none;
        font-family:inherit;
      }
      .sbi-edit input:focus { border-color:#7c3aed; }
      .sbi-save-btn {
        width:100%; padding:5px; background:linear-gradient(135deg,#7c3aed,#0891b2);
        border:none; border-radius:5px; color:#fff; font-size:11px; font-weight:700;
        cursor:pointer; font-family:inherit;
      }
      .sbi-progress { height:3px; border-radius:2px; background:#1e1e33; margin-top:10px; overflow:hidden; }
      .sbi-progress-fill { height:100%; border-radius:2px; transition:width .5s ease, background .4s; }
    </style>

    <div id="sbi-box">
      <div class="sbi-header">
        <span class="sbi-logo">📊 StudyBI</span>
        <button class="sbi-cfg" id="sbi-toggle-cfg" title="Configurar disciplina">⚙️</button>
      </div>

      <div class="sbi-stats">
        <div class="sbi-stat">
          <div class="sbi-val" id="sbi-total">${sessionStats.total}</div>
          <div class="sbi-lbl">Questões</div>
        </div>
        <div class="sbi-stat">
          <div class="sbi-val" id="sbi-acc" style="color:${accColor}">${acc}%</div>
          <div class="sbi-lbl">Acerto</div>
        </div>
        <div class="sbi-stat">
          <div class="sbi-streak" id="sbi-streak">${streakFire}</div>
          <div class="sbi-lbl">Sequência</div>
        </div>
      </div>

      <div class="sbi-progress">
        <div class="sbi-progress-fill" style="width:${acc}%; background:${accColor}"></div>
      </div>

      <div id="sbi-cfg-section" style="display:none; margin-top:10px;">
        <hr class="sbi-divider" style="margin-top:10px;">
        <div class="sbi-edit">
          <div class="sbi-cat">Disciplina</div>
          <input id="sbi-disc" value="" placeholder="ex: Fonética">
          <div class="sbi-cat">Matéria</div>
          <input id="sbi-mat" value="" placeholder="ex: Ortografia">
          <button class="sbi-save-btn" id="sbi-save">Salvar</button>
        </div>
      </div>

      <div id="sbi-cat-display" style="margin-top:8px;">
        <div class="sbi-cat">Registrando em</div>
        <div class="sbi-cat-val" id="sbi-cat-label">—</div>
      </div>
    </div>
  `;

  // Carrega disc/mat atual
  chrome.storage.local.get(['disc','mat'], d => {
    const discInput = w.querySelector('#sbi-disc');
    const matInput  = w.querySelector('#sbi-mat');
    const catLabel  = w.querySelector('#sbi-cat-label');
    if (discInput) discInput.value = d.disc || '';
    if (matInput)  matInput.value  = d.mat  || '';
    if (catLabel)  catLabel.textContent = (d.disc && d.mat) ? `${d.disc} › ${d.mat}` : '⚠️ Defina abaixo';
  });

  // Toggle config
  w.querySelector('#sbi-toggle-cfg').addEventListener('click', () => {
    const sec = w.querySelector('#sbi-cfg-section');
    sec.style.display = sec.style.display === 'none' ? 'block' : 'none';
  });

  // Salvar disc/mat
  w.querySelector('#sbi-save').addEventListener('click', () => {
    const d = w.querySelector('#sbi-disc').value.trim();
    const m = w.querySelector('#sbi-mat').value.trim();
    chrome.storage.local.set({ disc: d, mat: m });
    w.querySelector('#sbi-cfg-section').style.display = 'none';
    w.querySelector('#sbi-cat-label').textContent = (d && m) ? `${d} › ${m}` : '⚠️ Defina acima';
    showToast('✓ Disciplina salva!', '#7c3aed');
  });
}

function animateWidget(isCorrect) {
  const box = document.getElementById('sbi-box');
  if (!box) return;
  box.classList.remove('correct', 'wrong');
  void box.offsetWidth; // reflow
  box.classList.add(isCorrect ? 'correct' : 'wrong');

  // Anima o número de questões
  const totalEl = document.getElementById('sbi-total');
  if (totalEl) { totalEl.classList.remove('pop'); void totalEl.offsetWidth; totalEl.classList.add('pop'); }
}

// ── Init ──────────────────────────────────────────────────────────────────────
renderWidget();
heartbeat({});

// Detecta paginação (mudança de URL sem reload)
let lastUrl = location.href;
new MutationObserver(() => {
  if (location.href !== lastUrl) {
    lastUrl = location.href;
    setTimeout(renderWidget, 800);
  }
}).observe(document.body, { childList: true, subtree: true });

// ── Toast ──────────────────────────────────────────────────────────────────────
function showToast(msg, color) {
  const existing = document.getElementById('studybi-toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.id = 'studybi-toast';
  toast.textContent = msg;
  toast.style.cssText = `
    position:fixed; bottom:24px; left:50%; transform:translateX(-50%);
    z-index:2147483647; background:#0f0f1d; color:#eeeeff; padding:10px 20px;
    border-radius:20px; font-size:13px; font-family:Inter,sans-serif;
    border:1px solid ${color || '#7c3aed'};
    box-shadow:0 4px 24px rgba(0,0,0,.6);
    opacity:0; transition:opacity .25s, transform .25s;
    transform:translateX(-50%) translateY(8px);
  `;
  document.body.appendChild(toast);
  requestAnimationFrame(() => {
    toast.style.opacity = '1';
    toast.style.transform = 'translateX(-50%) translateY(0)';
  });
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(-50%) translateY(8px)';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}
