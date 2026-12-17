// StudyBI · Gran Questões (mundo isolado, roda depois de content.js).
// gran-hook.js avisa quando o Gran corrigiu uma questão; aqui lemos o bloco da
// questão na página (disciplina, assunto, banca, enunciado) e registramos com
// as mesmas funções do QConcursos (logQuestion, showErrorModal, logged...).
//
// Estrutura da página (dez/2026):
//   .ds-question
//     .ds-question__header__top__id           "Q4309899"
//     .ds-question__header__top__subject a    disciplina [, assunto]
//     .ds-question__header__bottom            "Ano: … Banca: … Prova: …"
//     .ds-question__body__statement           enunciado
//     .ds-question__body__options__option     alternativas (--right = gabarito, --selected = marcada)
//       .ds-question__body__options__option__label        "A"
//       .ds-question__body__options__option__description  texto

function granBlock(questionId) {
  const qid = `Q${questionId}`;
  for (const el of document.querySelectorAll('.ds-question__header__top__id')) {
    if ((el.innerText || el.textContent || '').trim() === qid) return el.closest('.ds-question');
  }
  return null;
}

function granParse(block, questionId) {
  const subj = [...block.querySelectorAll('.ds-question__header__top__subject a')]
    .map(a => (a.innerText || a.textContent || '').trim()).filter(Boolean);
  const disc = subj[0] || 'Não informada';
  const mat  = subj[1] || 'Não informada';

  const info = block.querySelector('.ds-question__header__bottom')?.innerText || '';
  const bancaMatch = info.match(/Banca:\s*(.+?)(?=\s*(?:Prova|Ano|Órgão|Cargo)\s*:|\n|$)/);
  const banca = bancaMatch ? bancaMatch[1].trim() : 'Não informada';

  const statement = normalizeExtracted(block.querySelector('.ds-question__body__statement')?.innerText || '');
  const options = [...block.querySelectorAll('.ds-question__body__options__option')].map(o => ({
    letter: (o.querySelector('.ds-question__body__options__option__label')?.innerText || '').trim(),
    text:   normalizeExtracted(o.querySelector('.ds-question__body__options__option__description')?.innerText || ''),
    right:  o.className.includes('--right'),
  }));
  const alts = options.filter(o => o.text).map(o => o.letter ? `${o.letter}) ${o.text}` : o.text).join('\n\n');
  const right = options.find(o => o.right);

  const canon = canonDiscMat(disc, mat);
  return {
    questionId:    `Q${questionId}`,
    disc:          canon.disc,
    mat:           canon.mat,
    banca,
    questionText:  alts ? `${statement}\n\n${alts}` : statement,
    correctAnswer: right ? `${right.letter}) ${right.text}` : null,
  };
}

window.addEventListener('message', (e) => {
  if (e.source !== window || !e.data || e.data.__akatGran !== true) return;
  const { questionId, correct } = e.data;
  if (!/^\d+$/.test(String(questionId))) return;

  // O Gran pinta o resultado logo depois da resposta da API: espera um pouco
  // para ler o gabarito (--right) já marcado no bloco.
  setTimeout(() => {
    const block = granBlock(questionId);
    const data = block
      ? granParse(block, questionId)
      : { questionId: `Q${questionId}`, disc: 'Não informada', mat: 'Não informada', banca: 'Não informada', questionText: null, correctAnswer: null };
    if (!block) console.log('[StudyBI] Gran: questão respondida, mas o bloco não foi achado na página', questionId);

    if (logged.has(data.questionId)) { showToast('📌 Questão já registrada no StudyBI!', '#7878a0'); return; }
    if (pending.has(data.questionId)) return;
    pending.add(data.questionId);
    const done = () => pending.delete(data.questionId);

    if (!correct) {
      showErrorModal(({ errorType, tema }) => {
        logQuestion({ ...data, correct: false, errorType: errorType || null, tema: tema || null }).finally(done);
      });
    } else {
      logQuestion({ ...data, correct: true }).finally(done);
    }
  }, 400);
});
