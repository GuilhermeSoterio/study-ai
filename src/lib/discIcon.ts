// ── Ícones por disciplina ─────────────────────────────────────────────────────

export const DISC_ICON_MAP: [RegExp, string][] = [
  [/direito.*(admin|adm)/i,      '📋'],
  [/direito.*(const)/i,          '📜'],
  [/direito.*(penal|crim)/i,     '🔒'],
  [/direito.*(civil)/i,          '📄'],
  [/direito.*(process)/i,        '📑'],
  [/direito.*(trab)/i,           '📋'],
  [/direito/i,                   '📋'],
  [/portugu|língua|redaç/i,      '📖'],
  [/matem|aritm|álgebr/i,        '🔢'],
  [/raciocín|lógic/i,            '🎯'],
  [/informat|\bti\b|tecnologia/i,'💻'],
  [/contab/i,                    '📊'],
  [/econom/i,                    '📈'],
  [/estat/i,                     '📉'],
  [/atualid|contempor/i,         '📰'],
  [/histór|histor/i,             '📅'],
  [/geograf/i,                   '🗺️'],
  [/inglês|ingles/i,             '📝'],
  [/espanhol/i,                  '📝'],
  [/audit/i,                     '🔍'],
  [/legisl/i,                    '📋'],
  [/ética|etica/i,               '📋'],
  [/segurança|seguranca/i,       '🔐'],
  [/financ|fiscal|tribut/i,      '💰'],
  [/biolog/i,                    '🔬'],
  [/quím|quim/i,                 '🧪'],
  [/físic|fisic/i,               '⚡'],
  [/saúde|saude/i,               '🏥'],
  [/ambi|ecolog/i,               '🌿'],
  [/psicolog/i,                  '🧠'],
  [/sociol/i,                    '👥'],
  [/filosof/i,                   '💭'],
  [/arquiv/i,                    '🗂️'],
  [/gestão|gestao|admin/i,       '📋'],
  [/fonét|fonet|língua/i,        '📢'],
]

export function getDiscIcon(disc: string): string {
  for (const [re, icon] of DISC_ICON_MAP) {
    if (re.test(disc)) return icon
  }
  return '📌'
}
