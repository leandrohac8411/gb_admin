# Feedback da aula para o professor — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A avaliação que o aluno faz no diário (técnica: bem / às vezes / não; dificuldade 1–5) chega ao professor que deu a aula como totais sem nome, a partir de 3 respostas.

**Architecture:** Aluno grava um pedido em `academias/{a}/avaliacoesAula/{turma_data_aluno}`; o painel junta (como trocas/participação) numa coleção do painel `avaliacoesAula` (balde por mês, igual aos check-ins), apaga o pedido e põe `feedback` no espelho `portalProfessor/{id}` só com totais das aulas dele. O portal do professor lê do espelho.

**Tech Stack:** JS puro (ES modules), Firebase Firestore 10.12.2, testes `node --test` (`npm test`).

**Spec:** `docs/superpowers/specs/2026-12-09-feedback-aula-design.md`

## Global Constraints
- Professor vê só totais; nunca nomes nem respostas individuais (nem o painel mostra as respostas em tela).
- Totais só com `respostas >= 3` (`MIN_RESPOSTAS = 3`); guardar só 90 dias (`DIAS_FEEDBACK = 90`); no máximo 20 técnicas por resposta; nome de técnica até 80 caracteres.
- Valores de resultado: `"bem" | "asvezes" | "nao"`; dificuldade inteiro 1–5 ou `null`; no espelho a dificuldade é agrupada em 3 níveis `{1,3,5}` (≤2→1, 3→3, ≥4→5).
- Selo **revisar** quando `asvezes + nao > metade` das respostas daquela técnica.
- Texto do aviso ao aluno (exato): "Sua avaliação vai sem nome para o professor (aparece quando 3 ou mais alunos avaliam)."
- Regras mudam em `firestore.rules` **e** `firestore.rules.fase2`; o Leandro roda o `firebase deploy`. LF; sem commit/push sem pedido; fail 0.

## Review Focus
1. Aluno muda a avaliação da mesma aula → a resposta nova substitui a antiga (não conta 2x).
2. Aluno apaga as anotações → a resposta sai da soma (pedido com `tecnicas: {}` e `dificuldade: null` remove o item).
3. Aula trocada para outro professor → o feedback vai para quem deu (`donoDaAula`), não para o dono da turma.
4. Pedido estranho (turma/aluno inexistente, valor inválido, nome > 80, > 20 técnicas, data futura ou > 90 dias) → ignorado e apagado.
5. Balde mensal: o painel precisa aceitar o documento `avaliacoesAula-AAAA-MM` (regra `nomeOk`), senão o salvar falha inteiro.

---

### Task 1: Lógica pura do feedback

**Files:**
- Create: `js/logica/feedback-aula.js`
- Test: `tests/feedback-aula.test.mjs`

**Interfaces:**
- Produces:
  - `MIN_RESPOSTAS = 3`, `DIAS_FEEDBACK = 90`
  - `avaliacaoDaAula(aula) -> { tecnicas: {[nome]: "bem"|"asvezes"|"nao"}, dificuldade: 1..5|null }` (só técnicas com resultado; corta em 20; ignora nome vazio ou > 80)
  - `juntarAvaliacoesAula(d, pedidos, hojeISO) -> { mudou: boolean, apagar: string[] }` — muta `d.avaliacoesAula` (array de `{ id, turmaId, data, alunoId, tecnicas, dificuldade }`, id = `${turmaId}_${data}_${alunoId}`); apaga todo pedido lido; poda itens com `data < hoje-90`.
  - `feedbackDoProfessor(d, professorId, hojeISO) -> { [turma_data]: { respostas, tecnicas: [{ nome, bem, asvezes, nao }], dificuldade: { 1, 3, 5 } } }` — só aulas com `donoDaAula(d, turmaId, data) === professorId` (de `js/logica/escala.js`), data entre hoje-90 e hoje, `respostas >= 3`; técnicas ordenadas por mais respostas.
  - `precisaRevisar(t) -> boolean`

- [ ] **Step 1: Testes que falham** (`tests/feedback-aula.test.mjs`)
  - `avaliacaoDaAula` pega `{tecnicas:[{nome:"Raspagem",resultado:"bem"},{nome:"X",resultado:null}], dificuldade:3}` → `{ tecnicas: { Raspagem: "bem" }, dificuldade: 3 }`; 25 técnicas → 20; sem nada → `{ tecnicas: {}, dificuldade: null }`.
  - `juntarAvaliacoesAula`: pedido novo entra; segundo pedido do mesmo aluno/aula substitui (`length` continua 1, valor novo); pedido vazio remove; turma inexistente, aluno inexistente, `"talvez"`, dificuldade 7, data de amanhã e data de 91 dias atrás são ignorados; `apagar` tem todos os ids; item de 91 dias atrás já guardado é podado e `mudou === true`.
  - `feedbackDoProfessor`: 2 respostas → aula ausente; 3 respostas (bem, bem, nao em "Raspagem"; dificuldades 2,3,5) → `{ respostas: 3, tecnicas: [{ nome: "Raspagem", bem: 2, asvezes: 0, nao: 1 }], dificuldade: { 1: 1, 3: 1, 5: 1 } }`; aula trocada (`aulasDadas` com `professorId` de outro) vai para o outro e não para o dono da turma.
  - `precisaRevisar({bem:2,asvezes:1,nao:2})` → true; `({bem:3,asvezes:1,nao:1})` → false.
- [ ] **Step 2:** `node --test tests/feedback-aula.test.mjs` → FAIL (módulo não existe).
- [ ] **Step 3:** Implementar `js/logica/feedback-aula.js` com as assinaturas acima (turma tem que dar no dia: `Number(turma.diaSemana) === diaSemana(data)`, como `turmaDoDia` em `portal-equipe.js`).
- [ ] **Step 4:** `node --test tests/feedback-aula.test.mjs` → PASS.

### Task 2: Guardar no painel (balde por mês) e regras

**Files:**
- Modify: `js/dados-extras.js` (`COLECOES_EXTRAS` + `avaliacoesAula: []` nos dados gerados), `js/logica/baldes.js` (`chaveDe`), `firestore.rules`, `firestore.rules.fase2`
- Test: `tests/baldes.test.mjs`, `tests/regras-academias.test.mjs`

**Interfaces:**
- Produces: `chaveDe("avaliacoesAula", { data: "2026-12-09" }) === "avaliacoesAula-2026-12"`; coleção de pedidos `academias/{a}/avaliacoesAula/{id}` com chaves `['alunoId','turmaId','data','tecnicas','dificuldade','criadoEm']`.

- [ ] **Step 1: Testes que falham**
  - baldes: `chaveDe` acima; dados com 2 avaliações em meses diferentes viram 2 documentos e voltam iguais (ida e volta).
  - regras (as duas fases): `nomeOk` aceita `avaliacoesAula-[0-9]{4}-[0-9]{2}`; bloco `match /academias/{a}/avaliacoesAula/{id}` com: `allow read` só `membro(a) || superadmin()` ou `alunoDa(a) && resource.data.alunoId == meuAlunoId()`; `allow delete: if membro(a) || superadmin()`; `allow create, update: if alunoDa(a)` com `keys().hasOnly([...6 chaves])`, `alunoId == meuAlunoId()`, `id == alunoId + '_' + turmaId + '_' + data`, `turmaId in .../academias/$(a)/portalGrade/atual).data.turmas`, `tecnicas is map && tecnicas.size() <= 20 && tecnicas.values().hasOnly(['bem','asvezes','nao'])`, `dificuldade == null || dificuldade in [1,2,3,4,5]`, `criadoEm == request.time`.
- [ ] **Step 2:** `node --test tests/baldes.test.mjs tests/regras-academias.test.mjs` → FAIL.
- [ ] **Step 3:** Implementar (regra nova logo depois de `participacaoProfessor`).
- [ ] **Step 4:** mesmos testes → PASS; `npm test` → fail 0.

### Task 3: Aluno manda a avaliação

**Files:**
- Modify: `js/aluno/nuvem.js`, `js/aluno/dados.js`, `js/aluno/telas/checkin.js`
- Test: `tests/portal-caminhos.test.mjs`

**Interfaces:**
- Consumes: `avaliacaoDaAula` (Task 1).
- Produces: `enviarAvaliacao(alunoId, turmaId, data, { tecnicas, dificuldade })` em `js/aluno/nuvem.js` (`setDoc` em `caminho("avaliacoesAula")`, id `${alunoId}_${turmaId}_${data}`, `criadoEm: serverTimestamp()`).

- [ ] **Step 1: Teste que falha:** `salvarAula` chama `n.enviarAvaliacao(` com `avaliacaoDaAula(aula)` depois de `salvarDiario`, dentro de `.catch(` (falha não bloqueia o diário); `excluirAula` manda `{ tecnicas: {}, dificuldade: null }` (turma e data saem do id `turma_data`, cortando no último `_`); `checkin.js` contém o texto exato do aviso.
- [ ] **Step 2:** `node --test tests/portal-caminhos.test.mjs` → FAIL.
- [ ] **Step 3:** Implementar; o aviso fica em `<small class="muted">` logo abaixo da lista de técnicas.
- [ ] **Step 4:** → PASS.

### Task 4: Painel junta e põe no espelho do professor

**Files:**
- Modify: `js/nuvem/portal.js`, `js/logica/portal-sincronia.js`, `js/logica/portal-equipe.js` (`espelhoProfessor`), `js/telas/index.js`
- Test: `tests/portal-equipe.test.mjs`, `tests/professor-perfil-eventos.test.mjs`

**Interfaces:**
- Consumes: `juntarAvaliacoesAula`, `feedbackDoProfessor` (Task 1).
- Produces: `ouvirAvaliacoesAula(cb)` / `apagarAvaliacoesAula(ids)` em `js/nuvem/portal.js` (mesmo molde de `ouvirParticipacoesProfessor`); tipo `"avaliacao"` em `juntarEquipe`; `ouvirAvaliacoesAula(aoMudar)` no retorno da sincronia; `espelhoProfessor(...).feedback`.

- [ ] **Step 1: Testes que falham:** `espelhoProfessor(d, p, hoje).feedback` traz a aula com 3 respostas dadas por `p`; texto: `portal-sincronia.js` trata `tipo === "avaliacao"` com `juntarAvaliacoesAula` e `apagarAvaliacoesAula`; `js/telas/index.js` liga `ouvirAvaliacoesAula` e para no sair (como `pararParticipacaoProf`).
- [ ] **Step 2:** → FAIL. **Step 3:** implementar. **Step 4:** → PASS.

### Task 5: Professor vê o feedback

**Files:**
- Modify: `js/professor/telas/agenda.js` (`passada`), `js/professor/telas/aula.js`, `css/professor.css` (+ subir o `v=` do CSS nos `index.html` de professor)
- Test: `tests/portal-professor.test.mjs`

**Interfaces:**
- Consumes: `e.espelho.feedback` (Task 4), `precisaRevisar`, `MIN_RESPOSTAS` (Task 1).

- [ ] **Step 1: Testes que falham** (função pura exportada de `aula.js`: `feedbackHTML(f)`):
  - `feedbackHTML(undefined)` → contém "Ainda poucas avaliações"; com `{ respostas: 8, tecnicas: [{ nome: "Passagem", bem: 2, asvezes: 3, nao: 3 }], dificuldade: { 1: 1, 3: 6, 5: 1 } }` → contém "Como a turma saiu", "8 avaliaram", "Passagem", "revisar", "puxada"; nome com `<` sai escapado.
  - `agenda.js` mostra `${f.respostas} avaliaram` na linha da aula passada quando há feedback.
- [ ] **Step 2:** → FAIL. **Step 3:** implementar: barras empilhadas verde/amarelo/vermelho (`#1f8a5b`, `#d98a16`, `#c8201b`, as cores do aluno); dificuldade mais votada como "tranquila / puxada / muito pesada para a maioria"; bloco só em aula passada. **Step 4:** → PASS; `npm test` → fail 0.
- [ ] **Step 5:** Conferir no navegador local (`/professor`, dados fictícios) a tela da aula e a agenda; atualizar `docs/PUBLICAR.md` com "publicar as regras (avaliacoesAula)".
