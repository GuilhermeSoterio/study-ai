// StudyBI · Gran Questões: roda no contexto da PÁGINA (world MAIN).
// O Gran corrige a questão no servidor: ao clicar em Responder ele faz
//   PUT https://rota-api.grancursosonline.com.br/v2/questao/<id>/responder
// e recebe { data: { resposta: "certa" | "errada" } }.
// Aqui só observamos essa resposta e avisamos o gran.js (mundo isolado da
// extensão) por postMessage. Nada é alterado nas requisições do site.
(() => {
  const RE = /\/questao\/(\d+)\/responder(?:\?|$)/;

  function report(url, method, status, text) {
    try {
      if (String(method).toUpperCase() !== 'PUT' || status !== 200) return;
      const m = RE.exec(String(url));
      if (!m) return;
      const resposta = JSON.parse(text)?.data?.resposta;
      if (resposta !== 'certa' && resposta !== 'errada') return;
      window.postMessage({ __akatGran: true, questionId: m[1], correct: resposta === 'certa' }, location.origin);
    } catch { /* resposta fora do formato esperado: ignora */ }
  }

  const open = XMLHttpRequest.prototype.open;
  const send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url) {
    this.__akat = { method, url };
    return open.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function () {
    const info = this.__akat;
    if (info && RE.test(String(info.url))) {
      this.addEventListener('load', () => {
        let text = '';
        try { text = typeof this.response === 'string' ? this.response : JSON.stringify(this.response); } catch {}
        report(info.url, info.method, this.status, text);
      });
    }
    return send.apply(this, arguments);
  };

  const origFetch = window.fetch;
  window.fetch = async function (input, init) {
    const res = await origFetch.apply(this, arguments);
    try {
      const url = typeof input === 'string' ? input : input?.url;
      const method = init?.method || input?.method || 'GET';
      if (RE.test(String(url))) res.clone().text().then(t => report(url, method, res.status, t)).catch(() => {});
    } catch {}
    return res;
  };
})();
