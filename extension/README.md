# Extensão AkatPosse · QConcursos e Gran Questões

Registra automaticamente no AkatPosse as questões respondidas no QConcursos
e no Gran Questões (questoes.grancursosonline.com.br, desde a v1.13)
(sessões, questões e erros).

## Instalar em qualquer máquina

1. Baixe **https://study-ai-snowy.vercel.app/extension.zip** e extraia numa pasta
   que não vá ser apagada (ex.: `Documentos\new-age-extensao`).
   - Alternativa: `git clone` do repositório e use a pasta `extension/`.
2. No Chrome, abra `chrome://extensions`.
3. Ligue o **Modo do desenvolvedor** (canto superior direito).
4. Clique em **Carregar sem compactação** e selecione a pasta extraída
   (a que contém o `manifest.json`).
5. Fixe o ícone da extensão na barra (ícone de quebra-cabeça → alfinete).
6. Clique no ícone e entre com o **mesmo e-mail e senha do AkatPosse**.
7. Abra uma questão no qconcursos.com e responda: o painel da extensão aparece
   na página e a sessão cai no Histórico como "QConcursos".

> A pasta precisa continuar existindo: o Chrome carrega a extensão direto dela.

### "O arquivo de manifesto está faltando ou não pode ser lido"

- **Pasta errada:** a pasta escolhida precisa ter o `manifest.json` *direto dentro
  dela*. O "Extrair tudo" do Windows às vezes cria uma subpasta
  (`extensao\extension\manifest.json`): entre nela e selecione essa.
- **Zip não extraído:** não selecione o `.zip` nem abra-o pelo Explorer; extraia
  primeiro (botão direito → Extrair tudo).
- **OneDrive:** evite pastas sincronizadas (`OneDrive\Documentos`). Se for usar,
  clique com o botão direito na pasta → *Sempre manter neste dispositivo*.
  O mais simples é extrair em `Downloads` aceitando o destino sugerido.
- **"Não pôde criar o diretório especificado"** ao extrair: o destino está numa
  pasta protegida (ex.: `C:\Usuários`, fora da sua pasta pessoal). Extraia em
  `Downloads` ou dentro da sua pasta de usuário.

## Atualizar

- **Pelo zip:** baixe o `extension.zip` de novo, substitua os arquivos da pasta
  e clique em ↻ (recarregar) no card da extensão em `chrome://extensions`.
- **Pelo git:** `git pull` e ↻ no card da extensão.

Depois de recarregar, atualize (F5) as abas do QConcursos que estiverem abertas.

## Para quem desenvolve

- Arquivos: `manifest.json`, `content.js` (detecta respostas no QConcursos e grava
  no Supabase), `popup.html`/`popup.js` (login).
- A chave em `popup.js` é a *publishable key* do Supabase, pública por design
  (a mesma do site); o acesso aos dados é protegido por RLS.
- Ao mudar algo aqui, suba a `version` do `manifest.json` e gere o zip:

  ```
  npm run pack:extension
  ```

  Isso grava `public/extension.zip`, que vai junto no próximo deploy.
- Disciplinas: `TREE_DISCS`/`DISC_ALIASES` em `content.js` precisam bater com os
  nomes de `src/lib/skillTreeSefaz.ts` (árvore atual).

## Gran Questões (v1.13)

- `gran-hook.js` roda no contexto da página (`world: MAIN`) e observa a resposta de
  `PUT rota-api.grancursosonline.com.br/v2/questao/<id>/responder`
  (`{ data: { resposta: "certa" | "errada" } }`). Avisa o `gran.js` por `postMessage`.
- `gran.js` roda depois de `content.js` (mesmo mundo isolado) e reaproveita
  `logQuestion`, `showErrorModal`, o widget e o toast. Lê disciplina/assunto,
  banca, enunciado e gabarito do bloco `.ds-question` da questão.
- As sessões entram com `source = 'Gran Questões'`.
