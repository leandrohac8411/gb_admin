# Auditoria para o dono — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O dono vê quem entrou, quem fez o quê nos portais e quem editou/excluiu o quê no painel, numa tela "Auditoria" só dele.

**Architecture:** Cada app grava eventos append-only em `academias/{a}/auditoria/{id}` (um doc por evento; uma gravação do painel = um doc com a lista de itens). A lógica pura (diff → itens, frases, limite de entrada, cortes) fica em `js/logica/auditoria.js`; cada `nuvem` ganha `registrarAuditoria`; o painel captura edições no `store.salvar` de `js/logica/painel-store.js`. A regra do Firestore só deixa criar em nome próprio, ninguém altera, só o dono lê, e o dono apaga só registros com mais de 180 dias.

**Tech Stack:** Vanilla JS (módulos ES), Firebase Web SDK 10.12.2 (CDN), `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-17-auditoria-design.md`

## Global Constraints

- Custo zero: sem Blaze, sem Cloud Functions. Abaixo de ~1 mil gravações/dia na GB Sobradinho.
- Só dono (`membro.papel === "dono"`) e superadmin leem e veem a tela; "auditoria" **não** entra em `MODULOS` (`js/dados-extras.js`), então nenhum perfil pode recebê-la.
- Um erro ao registrar **nunca** derruba a ação principal: `registrarAuditoria` engole o erro (só `console.error`).
- Gravações automáticas não viram edição de pessoa: `store.salvar({ sistema: true })` não registra.
- Entrada: no máximo uma por pessoa por app a cada **4 horas** (`localStorage`, chave `auditoria:entrou:{app}:{uid}`).
- Cópia do excluído: item inteiro; strings que começam com `data:` ou têm mais de **2000** caracteres viram `"(cortado)"`; no máximo **20** itens por documento (mais itens → vários documentos, nunca descartar).
- Retenção: **180 dias**.
- Campos ignorados na comparação de edição: `_o`, `atualizadoEm`, `criadoEm`.
- Texto em frases de gente, visual do sistema (`#c8201b`, `#151517`, `--soft`), abas em `.chips.seg`, sem rolagem lateral no celular.
- LF nos arquivos; suíte `npm test` em fail 0 antes de cada commit; commit só quando o dono disser "Sim, commit e push" (os passos "Commit" abaixo ficam acumulados até lá); mensagem termina com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Mudou `firestore.rules` → lembrar o dono de rodar `firebase deploy --only firestore:rules`.

## Review Focus

1. Excluir um aluno com foto/rosto em base64 → a cópia não pode estourar 1 MiB; campo vira "(cortado)" (teste na Task 1).
2. "Apagar dados de exemplo" exclui centenas de itens → vários documentos de 20 itens, nenhum perdido (Task 1, `emLotes`).
3. Abrir o painel gera mensalidades do mês / completa perfis / sincroniza portal → nenhum registro em nome da pessoa (Task 3).
4. Funcionário da equipe tenta ler a auditoria → regra recusa (Task 2, teste de texto da regra).
5. Mudança vinda de outro aparelho (leitura nova do banco) → não aparece como edição de quem só estava com o painel aberto (Task 3).

---

### Task 1: Lógica pura da auditoria

**Files:**
- Create: `js/logica/auditoria.js`
- Test: `tests/auditoria.test.mjs`

**Interfaces:**
- Produces:
  - `itensDoSalvar(baseAntes, escritas) -> Array<{ tipo: "criou"|"editou"|"excluiu", colecao, id, rotulo, mudancas?, copia? }>` — `baseAntes` é o `store.base` antes do diff (`{ itens: { [doc]: { [id]: { j, o } } }, config }`), `escritas` é a saída de `diferencas` (`[{ doc, itens: { [id]: obj|null } } | { doc: "config", valor }]`). Item ausente em `baseAntes` → `criou`; valor `null` → `excluiu` com `copia` = `JSON.parse(antes.j)` cortada; senão `editou` com `mudancas: [{ campo, antes, depois }]` (só campos de 1º nível diferentes, fora os ignorados). `config` vira um item `editou` com `colecao: "config"`. A coleção vem do nome do doc (`checkins-2026-10` → `checkins`).
  - `rotuloDoItem(colecao, item, dados) -> string` — legível: aluno → nome; mensalidade → `"Mensalidade 10/2026 · João Silva"`; turma → nome/horário; demais coleções → `item.nome || item.titulo || item.descricao`, fallback `"item"`. Nome da coleção em português numa tabela `NOMES_COLECAO`.
  - `cortarCopia(obj) -> obj` (regra das strings de Global Constraints, recursiva).
  - `emLotes(itens, max = 20) -> Array<Array>`.
  - `deveRegistrarEntrada(armazenamento, app, uid, agoraMs) -> boolean` — true e grava a marca se a última foi há ≥ 4h (ou não existe).
  - `frase(evento) -> string` — ex.: entrada `"Fernando entrou no portal do professor"`; edição `"Stephany editou Mensalidade 10/2026 · João Silva: pagoEm vazio → 16/12/2026, forma vazio → Pix"`; exclusão `"Stephany excluiu o aluno João Silva"`; ação de portal pela tabela `ACOES` (`foto-aula` "postou a foto da aula", `chamada` "lançou a presença", `avaliacao` "avaliou alunos", `troca` "trocou uma aula", `evento` "criou um evento", `checkin` "fez check-in", `perfil` "editou o perfil", `diario` "escreveu no Diário de Tatame", `peso` "registrou o peso", `inscricao` "se inscreveu em evento", `pagamento` "avisou um pagamento", `avaliou-aula` "avaliou a aula").

- [ ] **Step 1: Write the failing tests** em `tests/auditoria.test.mjs`:
  - `itensDoSalvar` com base contendo `alunos: { a1: {j: '{"id":"a1","nome":"Ana","faixa":"branca"}'} }` e escritas `[{doc:"alunos", itens:{ a1: {id:"a1",nome:"Ana",faixa:"azul",_o:1}, a2: {id:"a2",nome:"Bia",_o:2} }}]` → `editou a1` com `mudancas` `[{campo:"faixa",antes:"branca",depois:"azul"}]` e `criou a2`.
  - Valor `null` → `excluiu` com `copia.nome === "Ana"`.
  - Campo `foto: "data:image/png;base64,AAAA"` e string de 2500 chars na cópia → `"(cortado)"`.
  - `emLotes` de 45 itens → tamanhos `[20, 20, 5]`.
  - `deveRegistrarEntrada` com armazenamento falso: 1ª chamada true, +1h false, +4h true.
  - Doc `checkins-2026-10` → `colecao === "checkins"`.
  - `frase` de uma exclusão de aluno contém `"excluiu"` e o nome.
- [ ] **Step 2:** `node --test tests/auditoria.test.mjs` → FAIL (módulo não existe).
- [ ] **Step 3:** Implementar `js/logica/auditoria.js` com as assinaturas acima (sem dependência de Firebase).
- [ ] **Step 4:** `node --test tests/auditoria.test.mjs` → PASS.
- [ ] **Step 5: Commit** `git add js/logica/auditoria.js tests/auditoria.test.mjs`.

### Task 2: Regra do Firestore

**Files:**
- Modify: `firestore.rules` (novo `match /academias/{a}/auditoria/{id}` junto dos outros `academias/{a}/…`)
- Test: `tests/auditoria-regras.test.mjs` (lê o texto da regra, no estilo de `tests/nuvem.test.mjs`)

**Interfaces:**
- Produces: documento com chaves só de `['em','uid','nome','papel','perfil','app','tipo','acao','alvo','itens','pessoaId']`.

- [ ] **Step 1: Failing test** que confere no texto de `firestore.rules`, dentro do bloco `auditoria`:
  - `allow read: if dono(a) || superadmin();`
  - `allow update: if false;`
  - `delete` exige `dono(a)` e `resource.data.em < request.time - duration.value(180, 'd')`
  - `create` exige `(membro(a) || superadmin() || professorDa(a) || alunoDa(a))`, `request.resource.data.uid == request.auth.uid`, `request.resource.data.em == request.time`, `app in ['painel','professor','aluno']`, `tipo in ['entrou','editou','acao']`, `keys().hasOnly([...])` e `itens` ausente ou `itens.size() <= 20`.
- [ ] **Step 2:** `node --test tests/auditoria-regras.test.mjs` → FAIL.
- [ ] **Step 3:** Escrever a regra (um `function auditoriaOk(d)` como os outros `…Ok`).
- [ ] **Step 4:** Test → PASS.
- [ ] **Step 5: Commit** `git add firestore.rules tests/auditoria-regras.test.mjs`.

> O `tipo` do documento do painel é sempre `"editou"` (o detalhe criou/editou/excluiu vai em cada `itens[]`); entradas são `"entrou"`; ações de portal, `"acao"`.

### Task 3: Painel — edições, exclusões e entrada

**Files:**
- Create: `js/nuvem/auditoria.js`
- Modify: `js/logica/painel-store.js` (`ligarStoreAoBanco`: `store.salvar(opcoes = {})`, novo parâmetro `registrar`)
- Modify: `js/telas/index.js` (passar `registrar`; marcar `{ sistema: true }` em `gerarMensalidadesDoMes` (linha ~339) e no `completarPerfis/atualizarModelosMsg` (linha ~297); registrar entrada após `await pronta`; os wrappers de `store.salvar` nas linhas ~234 e ~266 passam `opcoes` adiante)
- Modify: `js/logica/portal-sincronia.js` (as 5 chamadas `store.salvar()` → `store.salvar({ sistema: true })`)
- Test: `tests/auditoria-painel.test.mjs`

**Interfaces:**
- Consumes: `itensDoSalvar`, `emLotes`, `rotuloDoItem`, `deveRegistrarEntrada` (Task 1).
- Produces:
  - `js/nuvem/auditoria.js`: `registrarAuditoria(evento) -> Promise<void>` (addDoc em `caminho("auditoria")` com `em: serverTimestamp()`, `uid: auth.currentUser.uid`; catch → console.error); `lerAuditoria({ desdeMs, depoisDe = null, limite = 200 }) -> Promise<{ eventos, ultimo }>` (orderBy `em` desc, `startAfter(depoisDe)`); `apagarAntigos(limite = 100) -> Promise<number>` (where `em` < agora − 180 dias).
  - `ligarStoreAoBanco(store, { gravar, avisar, usuario, registrar })` — `registrar(itens)` é chamado só quando `!opcoes.sistema` e há itens; recebe a lista já com `rotulo` preenchido (usa `store.dados` para rótulos de exclusão via `copia`).
  - Em `index.js`, `registrar = itens => emLotes(itens).forEach(lote => registrarAuditoria({ nome, papel: membro.papel, perfil, app: "painel", tipo: "editou", itens: lote }))`.

- [ ] **Step 1: Failing tests** com store falso e `registrar` espião:
  - editar um aluno e `store.salvar()` → `registrar` chamado 1× com `[{tipo:"editou", colecao:"alunos", …}]`.
  - `store.salvar({ sistema: true })` → `registrar` não chamado, mas `gravar` chamado.
  - `ctl.aplicar(leituraNova)` (outro aparelho mudou um aluno) seguido de `store.salvar()` sem mudança local → `registrar` não chamado.
  - texto de `js/logica/portal-sincronia.js` não contém mais `store.salvar()` sem argumento (regex `/store\.salvar\(\)/` → sem ocorrências).
  - texto de `js/telas/index.js`: `gerarMensalidadesDoMes` usa `store.salvar({ sistema: true })`.
- [ ] **Step 2:** `node --test tests/auditoria-painel.test.mjs` → FAIL.
- [ ] **Step 3:** Implementar. A entrada do painel: após `await pronta`, `if (deveRegistrarEntrada(localStorage, "painel", usuario.uid, Date.now())) registrarAuditoria({ nome, papel, perfil, app: "painel", tipo: "entrou" })`. `nome` = `store.dados.usuarios` pelo e-mail ou `config.usuario.nome`; `perfil` = nome do perfil (Recepção, Estagiário…); dono → `"Administrador"`.
- [ ] **Step 4:** Test → PASS; `npm test` → fail 0.
- [ ] **Step 5: Commit**.

### Task 4: Portais — entrada e ações

**Files:**
- Modify: `js/professor/nuvem.js`, `js/aluno/nuvem.js` (cada um exporta `registrarAuditoria(evento)` igual ao do painel, com `app` fixo `"professor"`/`"aluno"`; reaproveitar o corpo comum num helper se couber sem trazer o painel junto)
- Modify: `js/professor/app.js` (`iniciar`, após `ctx.situacao = "pronto"`), `js/aluno/app.js` (após abrir o perfil): entrada com `deveRegistrarEntrada`.
- Modify (ação → `acao`): professor — `salvarFotoAula` (`foto-aula`), `enviarPresenca` (`chamada`), `salvarAvaliacao` (`avaliacao`), `gravarTroca` (`troca`), `enviarEvento` (`evento`); aluno — `fazerCheckin` (`checkin`), `salvarDiario` (`diario`), `registrarPeso` (`peso`), `pedirInscricao` (`inscricao`), `avisarPagamento` (`pagamento`), `enviarAvaliacao` (`avaliou-aula`), e `salvarPerfil` em `js/aluno/dados.js` (`perfil`). Registrar **depois** que a gravação principal resolve, com `pessoaId` = `professorId`/`alunoId` e `alvo` quando houver (`{ colecao, id: turmaId_data }`).
- Test: `tests/auditoria-portais.test.mjs` (texto dos arquivos: cada função listada chama `registrarAuditoria` com a `acao` certa; `app.js` de cada portal chama `deveRegistrarEntrada`).

- [ ] **Step 1:** Failing test.
- [ ] **Step 2:** `node --test tests/auditoria-portais.test.mjs` → FAIL.
- [ ] **Step 3:** Implementar (`.then(r => { registrarAuditoria(...); return r; })` para não mudar o retorno).
- [ ] **Step 4:** Test → PASS; `npm test` → fail 0.
- [ ] **Step 5: Commit**.

### Task 5: Resumo por pessoa e pendências

**Files:**
- Modify: `js/logica/auditoria.js`
- Test: `tests/auditoria-resumo.test.mjs`

**Interfaces:**
- Consumes: eventos lidos (`{ em: Date|ms, uid, nome, app, tipo, acao, pessoaId }`); `espelhoEquipe(d, hoje)`, `espelhoProfessor(d, p, hoje)` (`js/logica/portal-equipe.js`), `montarEstadoProfessor` (o que `js/professor/estado.js` usa), `resumoDoInicio` (`js/logica/portal-professor.js`), `paraAvaliarSemana` (`js/logica/avaliacao-professor.js`).
- Produces:
  - `resumoPorPessoa(eventos, hojeMs) -> Array<{ chave, nome, app, ultimo, entradas30, acoes30, ultimaAcao }>` ordenado do mais parado ao mais ativo.
  - `estadoDoProfessorNoPainel(d, professor, hojeISO, feitas = []) -> e` — monta o mesmo `e` do portal a partir dos espelhos (`pedidos: []`).
  - `pendenciasDoProfessor(d, professor, hojeISO, feitas) -> { presenca: n, avaliar: n, fotos: { com, total } }` — `presenca` = `resumoDoInicio(e, hoje, "23:59").pendencias.length`; `avaliar` = `paraAvaliarSemana(e, hoje, feitas).filter(x => !x.feita).length`; `fotos` = aulas dele nos últimos 30 dias com `config`/fotos conhecidas (informativo).
  - `situacaoDoAluno(aluno, temConta, eventos, inicioMs) -> "entrou" | "sem-entrada" | "sem-conta"` com texto `"sem entrada desde dd/mm"` usando `inicioMs` (1º evento da auditoria).
- [ ] **Step 1:** Failing tests: `resumoPorPessoa` com 3 eventos de 2 pessoas (ordem e contagem); `pendenciasDoProfessor` com `gerarDados("2026-12-16")` e um professor com aula de ontem sem presença → `presenca >= 1`; `situacaoDoAluno` nos três casos.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS + `npm test` fail 0. **Step 5: Commit**.

### Task 6: Tela Auditoria

**Files:**
- Create: `js/telas/auditoria.js`
- Modify: `js/menu.js` (item `auditoria` no grupo "Administração" + ícone), `js/telas/index.js` (`registrarTelas`), `css/admin.css` (`.aud-*`; bump `admin.css?v=` em `index.html` e `tests/permissoes-celular.test.mjs`)
- Test: `tests/auditoria-tela.test.mjs`

**Interfaces:**
- Consumes: `lerAuditoria`, `apagarAntigos` (Task 3); `frase` (Task 1); `resumoPorPessoa`, `pendenciasDoProfessor`, `situacaoDoAluno` (Task 5). Leitura das avaliações feitas: a mesma de `js/nuvem/portal.js`.
- Comportamento:
  - Se `store.membro?.papel !== "dono"` e não superadmin → mostra "Só o dono da academia vê a auditoria." e não lê nada. O menu esconde o item para quem tem `permitidas` (equipe), porque `auditoria` não está em nenhum perfil.
  - Abas `.chips.seg`: **Movimento** · **Equipe e professores** · **Alunos**.
  - Movimento: filtros Pessoa (select) · Tipo (`Tudo · Entradas · Edições · Exclusões · Portais`) · Período (`Hoje · 7 dias · 30 dias`); lista em frases com hora; clique numa edição abre folha com antes → depois; numa exclusão, a cópia em lista campo: valor; "Carregar mais" (200 por vez).
  - Equipe e professores: um cartão por pessoa (último acesso "há 3 dias", entradas em 30 dias, última ação); professores com "Presença não lançada: n", "Avaliações da semana: n", "Fotos: com/total".
  - Alunos: contagens (entraram em 30 dias · usam o Diário · sem entrada · sem conta) e lista com busca.
  - Ao abrir (só dono), `apagarAntigos()` em segundo plano.
- [ ] **Step 1:** Failing test: texto de `js/menu.js` tem `item("auditoria", "Auditoria")`; `MODULOS` em `js/dados-extras.js` **não** contém `"auditoria"`; `js/telas/auditoria.js` contém o aviso de só-dono; montar a tela com dados fictícios e eventos falsos (injetados via `ctx.auditoria = { ler, apagar }`) e conferir 3 abas e uma frase de exclusão.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS + `npm test` fail 0.
- [ ] **Step 5:** Conferência no navegador (aba nova em `localhost:8767`, nunca a aba "seed"): desktop e celular (375 px) sem rolagem lateral; screenshot.
- [ ] **Step 6: Commit** e lembrar `firebase deploy --only firestore:rules`.
