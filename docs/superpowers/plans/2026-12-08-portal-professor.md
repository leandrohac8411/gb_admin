# Portal do professor · entrega 1: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Objetivo:** criar o /professor com:
- escala, agenda e troca que vale na hora;
- presença pela foto (com convidados).

No painel, entram:
- o cadastro de e-mail e programas do professor;
- a tela Escala;
- os avisos no sino.

**Arquitetura:** espelho, como o /aluno.
- O painel grava `acessosEquipe`, `portalEquipe` e `portalProfessor`.
- O professor grava os pedidos (`trocasAula`, `presencasProfessor`, `assuntosAula`). O painel junta os pedidos.
- Lógica pura em `js/logica/*` com testes `node --test`.
- Telas verificadas no navegador com dados de exemplo, sem login.

**Tecnologia:** JS puro (módulos ES), Firebase 10.12.2 pelo CDN, face-api local (`/vendor/face-api`), regras do Firestore conferidas por texto.

**Desenho:** `docs/superpowers/specs/2026-12-08-portal-professor-design.md`

## Restrições globais

- Sem commit e sem push. O dono testa antes; deploy e push são com ele.
- `npm test` com 0 falhas ao fim de cada tarefa.
- Manter a quebra de linha de cada arquivo:
  - confira com `node -e` contando `\r\n`;
  - arquivo CRLF: editar normalizando e devolvendo `\r\n`;
  - CRLF conhecidos: `js/telas/financeiro.js`, `js/telas/comum.js`, `js/aluno/telas/perfil.js`, `js/aluno/telas/comum.js`, `js/aluno/foto.js`.
  - Misturados (não normalizar): `js/menu.js`, `js/telas/aluno.js`, `js/telas/dashboard.js`.
- Regex com barra invertida: usar a ferramenta Edit ou um `.cjs` no scratchpad, nunca template literal do bash.
- Tudo em `academias/{a}/...`, exceto `acessosEquipe/{email}`, que fica na raiz como `acessos`.
- As duas regras recebem as mudanças: `firestore.rules` e `firestore.rules.fase2`.
- Custo zero: sem Cloud Functions e sem Blaze.
- Não testar contra produção nem ler o banco de produção.
- Textos de tela em português, sem jargão técnico.
- Programas válidos: `"GB1"`, `"GB2"`, `"Kids"`. A turma `"GB1+GB2"` exige os dois.
- "Sumido" = mais de 14 dias sem treinar. A agenda vai até 28 dias à frente. As trocas são apagadas depois de 60 dias. Os nomes de convidados para sugestão vêm dos últimos 90 dias.
- O convidado vira prospect na 3ª aula com o mesmo nome (comparado sem acento, sem maiúsculas e sem espaços duplicados).

## Pontos de atenção na revisão

1. **Professor sem `programas`** (cadastros antigos): não pode ser escalado nem receber troca. O painel mostra o aviso "sem programas" e não quebra.
2. **A mesma aula vem por foto da recepção (painel) e por pedido do professor:** a presença não pode duplicar, e o convidado não pode contar duas vezes na mesma aula.
3. **Troca de uma aula que já passou:** o app não oferece. O painel junta mesmo assim, para o fechamento, mas o sino não avisa.
4. **Turma apagada ou com horário mudado com troca pendente:** a junção ignora a troca, sem erro.
5. **E-mail do professor igual ao de um aluno com portal:** os dois acessos coexistem, porque são coleções diferentes. O e-mail de um professor repetido em outro professor é recusado no formulário.

Cada um desses pontos tem teste na tarefa dona.

---

### Tarefa 1: Escala, habilitação e fechamento ciente de troca

**Arquivos:**
- Criar: `js/logica/escala.js`
- Modificar: `js/logica/fechamento.js` (`aulasDoMes`, `ajustar`, `resumoFechamento`)
- Testes: `tests/escala.test.mjs`, acrescentar em `tests/fechamento.test.mjs`

**Interfaces que esta tarefa produz:**
- `programasDaTurma(turma) -> string[]`. GB1 dá `["GB1"]`, GB2 dá `["GB2"]`, GB1+GB2 dá `["GB1","GB2"]`, Kids dá `["Kids"]`, e o resto dá `[]`.
- `habilitado(professor, turma) -> boolean`. Verdadeiro se `professor.programas` contém todos os programas da turma. Turma sem programa conhecido dá `false`.
- `professoresHabilitados(professores, turma) -> professor[]`, ordenados por nome (pt-BR).
- `donoDaAula({ turmas, aulasDadas }, turmaId, data) -> string|null`. Regra:
  - exceção com `aberta: true` dá `null`;
  - exceção com `professorId` dá esse professor;
  - senão, `turma.professorId || null`.
- `aulasDoPeriodo({ turmas, aulasDadas }, deISO, ateISO) -> [{ id, turmaId, data, horario, programa, categoria, professorId, professorDaTurma, aberta }]`, ordenadas por data e horário, com `id = turma_data`.
- `definirProfessorDaAula(d, id, professorId|null)`. `null` grava `aberta: true`. Voltar ao professor da turma remove a exceção, como no `ajustar` do fechamento.
- Em `fechamento.js`:
  - `aulasDoMes` passa a usar `donoDaAula`;
  - `contou` passa a ser `alunos > 0 || convidados > 0 || contar`, onde convidados vêm de `d.convidados` com o mesmo `turmaId` e `data`;
  - `ajustar` preserva `aberta` e os campos `trocadoEm` e `trocadoPor`.

- [ ] **Passo 1: escrever os testes que falham.** Em `tests/escala.test.mjs`:
  - `programasDaTurma({programa:"GB1+GB2"})` deve dar `["GB1","GB2"]`;
  - `habilitado({programas:["GB1"]}, {programa:"GB1+GB2"})` deve dar `false`;
  - `habilitado({programas:["Kids"]}, {programa:"GB1"})` deve dar `false`;
  - `habilitado({}, {programa:"GB1"})` deve dar `false` (ponto de atenção 1);
  - `donoDaAula` deve devolver `null` com `aberta`, o substituto com `professorId` e o professor da turma sem exceção;
  - `definirProfessorDaAula(d, id, null)` e depois `definirProfessorDaAula(d, id, professorDaTurma)` devem deixar `d.aulasDadas` vazio.

  Em `tests/fechamento.test.mjs`:
  - uma aula com `aberta: true` e presença entra em `semProfessor`;
  - uma aula sem aluno, mas com um item em `d.convidados`, tem `contou === true`.
- [ ] **Passo 2:** rodar `node --test tests/escala.test.mjs tests/fechamento.test.mjs`. **Esperado:** FALHA, com `escala.js` ausente ou com as asserções novas falhando.
- [ ] **Passo 3:** implementar `escala.js` e ajustar `fechamento.js`. `aulasDoPeriodo` percorre os dias como `aulasDoMes` (com `diaSemana` e `somarDias`).
- [ ] **Passo 4:** rodar `npm test`. **Esperado:** PASSA, 0 falhas.

### Tarefa 2: Convidados

**Arquivos:**
- Criar: `js/logica/convidados.js`
- Modificar: `js/dados-extras.js` (`"convidados"` em `COLECOES_EXTRAS` e `convidados: []` em `gerarExtras`)
- Testes: `tests/convidados.test.mjs`

**Interfaces que esta tarefa produz:**
- `chaveNome(nome) -> string`: sem acento, minúsculas e espaços colapsados.
- `nomesRecentes(convidados, hojeISO, dias = 90) -> string[]`: nomes únicos pela chave, com a grafia mais recente e ordenados.
- `registrarConvidados(d, { turmaId, data, professorId?, convidados: [{nome, prospectId?}] }, novoId) -> number`. Regras:
  - grava em `d.convidados` os itens `{ id, nome, turmaId, data, professorId?, prospectId? }`;
  - ignora nome vazio e repetição da mesma chave na mesma aula (ponto de atenção 2);
  - com `prospectId`, marca o prospect: `experimental.feita = data`;
  - devolve quantos gravou.
- `prospectsDeConvidados(d, hojeISO, novoId) -> prospect[]`. Regras:
  - pega quem tem 3 ou mais aulas pela chave, sem `prospectId`, e cujo nome ainda não existe em `d.prospects` (pela chave);
  - cria `{ id, nome, telefone: "", interesse: "Convidado", origem: "Convidado", etapa: "experimental", criadoEm: hojeISO, obs: "Treinou como convidado em dd/mm, dd/mm, dd/mm" }`;
  - quem chama faz o push.

- [ ] **Passo 1: escrever os testes que falham:**
  - "João  Silva" e "joao silva" na mesma aula gravam 1 item;
  - três aulas de "João Silva" geram 1 prospect, com `origem: "Convidado"` e a `obs` com as 3 datas;
  - chamar de novo não gera outro prospect;
  - um convidado com `prospectId` marca `experimental.feita` e não gera prospect novo;
  - `nomesRecentes` ignora convidado de mais de 90 dias.
- [ ] **Passo 2:** rodar `node --test tests/convidados.test.mjs`. **Esperado:** FALHA.
- [ ] **Passo 3:** implementar `convidados.js` e acrescentar a coleção em `dados-extras.js`.
- [ ] **Passo 4:** rodar `npm test`. **Esperado:** PASSA. `tests/dados.test.mjs` e os de coleções continuam verdes.

### Tarefa 3: Espelhos e junções do lado do painel (lógica pura)

**Arquivos:**
- Criar: `js/logica/portal-equipe.js`
- Testes: `tests/portal-equipe.test.mjs`

**Esta tarefa consome:**
- Tarefa 1: `donoDaAula`, `aulasDoPeriodo`, `habilitado`.
- Tarefa 2: `registrarConvidados`, `prospectsDeConvidados`, `nomesRecentes`.
- `aptidao` (graduacao.js), `temaDaAula` (só no portal), `espelhoGrade` e `logoValida` (portal.js).

**Interfaces que esta tarefa produz:**
- `podeTerAcessoProfessor(p) -> boolean`: verdadeiro com `emailValido(p.email)`.
- `espelhoAcessoProfessor(p, academiaId) -> { professorId, nome, ativo: true, academiaId }`.
- `espelhoEquipe(d, hojeISO) -> objeto` com:
  - `professores: {id: {nome, programas: [...]}}`;
  - `turmas: {id: {diaSemana, horario, programa, categoria, professorId, aula, duracaoMin}}`, adulto e kids;
  - `escala: {"turma_data": professorId|null}`, só as exceções de `aulasDadas` entre hoje−14 e hoje+28;
  - `cronograma`, `ancoras`;
  - `academia: {nome, logo}`;
  - `convidados: nomesRecentes(...)`.
- `etiquetasDoAluno(aluno, checkins, hojeISO) -> string[]`, subconjunto de `["primeira", "graduar", "sumido", "aniversario"]`:
  - `primeira`: nenhum check-in anterior a hoje;
  - `graduar`: `aptidao(...).tipo` não nulo;
  - `sumido`: o último check-in tem mais de 14 dias;
  - `aniversario`: o dia e mês do nascimento caem nos próximos 7 dias, contando hoje.
- `espelhoProfessor(d, p, hojeISO) -> { alunos, presencas }`:
  - `alunos: {id: {nome, faixa, graus, categoria, status, autorizaImagem, etiquetas}}`, só os ativos das categorias que ele dá (GB1 ou GB2 dá adulto; Kids dá kids);
  - `presencas: {"turma_data": [alunoIds]}`, com os check-ins dos últimos 90 dias dessas categorias;
  - nenhum campo de valor, plano, contato, documento ou nascimento completo.
- `juntarTrocas(d, trocas, hojeISO) -> { mudou, apagar: ids }`:
  - aplica cada troca com `definirProfessorDaAula`, gravando também `trocadoEm` (ms) e `trocadoPor` (`de`) na exceção;
  - ignora troca de turma inexistente ou de dia da semana errado (ponto de atenção 4);
  - `apagar` = trocas com `data` mais de 60 dias antes de hoje.
- `juntarPresencasProfessor(d, pedidos, novoId) -> { mudou, apagar: ids }`:
  - cria check-ins `{ id, alunoId, turmaId, data, hora, origem: "professor" }` só para quem ainda não está;
  - ignora alunoId inexistente;
  - chama `registrarConvidados` e faz o push de `prospectsDeConvidados`;
  - `apagar` = todos os pedidos lidos.

- [ ] **Passo 1: escrever os testes que falham:**
  - `espelhoProfessor` de um professor só Kids não traz aluno adulto;
  - nenhum aluno do espelho tem as chaves `valor`, `plano`, `telefone` ou `cpf`;
  - `etiquetasDoAluno` com o último check-in há 15 dias contém `"sumido"`, e há 14 dias não contém;
  - `espelhoEquipe` não traz `valorAula` nem `email`;
  - `juntarTrocas` com `para: null` deixa `donoDaAula === null`;
  - `juntarTrocas` de uma turma apagada não lança erro e devolve `mudou: false`;
  - `juntarPresencasProfessor` com um aluno já presente (por foto da recepção) não duplica o check-in (ponto de atenção 2);
  - o mesmo pedido duas vezes não duplica convidado.
- [ ] **Passo 2:** rodar `node --test tests/portal-equipe.test.mjs`. **Esperado:** FALHA.
- [ ] **Passo 3:** implementar `portal-equipe.js`.
- [ ] **Passo 4:** rodar `npm test`. **Esperado:** PASSA.

### Tarefa 4: Regras do banco

**Arquivos:**
- Modificar: `firestore.rules`, `firestore.rules.fase2`
- Testes: acrescentar em `tests/regras-academias.test.mjs` (mesmo padrão `bloco` e `funcao`, nas duas fases)

**O que entra (texto das regras):**
- `function professorDa(a)`: e-mail verificado; existe `acessosEquipe/{email}` com `ativo == true` e `academiaId == a`; `academiaAtiva(a)`.
- `function meuProfessorId()`: `get(acessosEquipe/email).data.professorId`.
- `function habilitado(progs, programa)`: `programa == 'GB1+GB2' ? progs.hasAll(['GB1','GB2']) : progs.hasAny([programa])`.
- `match /acessosEquipe/{email}`: espelha `/acessos/{email}`, trocando `alunoId` por `professorId`. Chaves: `professorId`, `nome`, `ativo`, `academiaId`.
- `academias/{a}`: o `read` passa a aceitar também quem tem `acessosEquipe` daquela academia.
- `portalEquipe/{id}`:
  - leitura: `membro || superadmin || professorDa`;
  - gravação: `membro || superadmin`.
- `portalProfessor/{pid}`:
  - leitura: `membro || superadmin || (professorDa && pid == meuProfessorId())`;
  - gravação: `membro || superadmin`.
- `trocasAula/{id}`:
  - leitura: `membro || superadmin || professorDa`;
  - apagar: `membro || superadmin`;
  - create e update pelo painel (`membro || superadmin`): chaves `turmaId`, `data`, `de`, `para`, `em`;
  - create e update pelo professor (`professorDa`):
    - mesmas chaves;
    - `em == request.time`;
    - `de == meuProfessorId()`;
    - `id == turmaId + '_' + data`.
  - Seja `eq = get(portalEquipe/atual).data` e `t = eq.turmas[turmaId]`.
  - O `donoAtual` é `resource.data.para` se o documento existe; senão, `eq.escala.get(id, t.professorId)`.
  - Uma destas duas tem que valer:
    - `donoAtual == meuProfessorId() && (para == null || habilitado(eq.professores[para].programas, t.programa))`;
    - `donoAtual == null && para == meuProfessorId() && habilitado(eq.professores[meuProfessorId()].programas, t.programa)`.
- `presencasProfessor/{id}`:
  - create e update por `professorDa`:
    - chaves `turmaId`, `data`, `professorId`, `alunoIds`, `convidados`, `criadoEm`;
    - `professorId == meuProfessorId()`;
    - `id == turmaId + '_' + data`;
    - `turmaId in get(portalEquipe/atual).data.turmas`;
    - `alunoIds` é lista com tamanho ≤ 80, e `convidados` é lista com tamanho ≤ 20;
    - `criadoEm == request.time`.
  - leitura: `membro || superadmin || (professorDa && resource.data.professorId == meuProfessorId())`;
  - apagar: `membro || superadmin`.
- `assuntosAula/{id}`:
  - leitura: `membro || superadmin || professorDa`;
  - create e update por `professorDa`:
    - chaves `turmaId`, `data`, `professorId`, `texto`;
    - `professorId == meuProfessorId()`;
    - `texto` é string com tamanho ≤ 200;
    - `id` confere.
  - apagar: `membro || superadmin || (professorDa && resource.data.professorId == meuProfessorId())`.
- `rostos/{pessoaId}`:
  - o `read` ganha `|| professorDa(a)`;
  - um novo `allow update: if professorDa(a) && rostoOk(request.resource.data) && pessoaId in get(portalProfessor/$(meuProfessorId())).data.alunos && request.resource.data.consentimento == resource.data.consentimento && request.resource.data.mini == resource.data.mini`.
- `fotos/{fotoId}`:
  - o `read` ganha `|| professorDa(a)`;
  - create e update ganham `|| professorDa(a)` na mesma condição de `fotoOk` e id.

- [ ] **Passo 1: escrever os testes que falham.** Nas duas fases:
  - a função `professorDa` contém `email_verified == true`, `acessosEquipe` e `academiaAtiva(a)`;
  - o bloco `portalProfessor/{pid}` contém `pid == meuProfessorId()`;
  - o bloco `trocasAula/{id}` contém `habilitado(` e `em == request.time`;
  - o bloco `painel/{doc}` **não** contém `professorDa` (o professor nunca lê o painel);
  - o bloco `rostos/{pessoaId}` contém `portalProfessor` e `consentimento == resource.data.consentimento`.
- [ ] **Passo 2:** rodar `node --test tests/regras-academias.test.mjs`. **Esperado:** FALHA.
- [ ] **Passo 3:** escrever as regras nos dois arquivos.
- [ ] **Passo 4:** rodar `npm test`. **Esperado:** PASSA. As regras ainda precisam do deploy do dono, que deve ser avisado no fim.

### Tarefa 5: Nuvem e sincronia do painel

**Arquivos:**
- Modificar: `js/nuvem/portal.js`, `js/logica/portal-sincronia.js`, `js/telas/index.js` (ouvir trocas e presenças)
- Testes: acrescentar em `tests/portal-sincronia.test.mjs` (nuvem falsa, como os testes atuais)

**Esta tarefa consome** da Tarefa 3: `espelhoAcessoProfessor`, `espelhoEquipe`, `espelhoProfessor`, `podeTerAcessoProfessor`, `juntarTrocas`, `juntarPresencasProfessor`.

**Interfaces que esta tarefa produz:**
- Em `nuvem/portal.js`:
  - `ref("acessosEquipe", id)` aponta para a raiz;
  - `lerAcessosEquipe()` (filtrando por `academiaId`);
  - `trocasPendentes()`;
  - `apagarTrocas(ids)`;
  - `ouvirTrocas(cb)`;
  - `presencasProfessorPendentes()`;
  - `apagarPresencasProfessor(ids)`;
  - `ouvirPresencasProfessor(cb)`;
  - `gravarTroca({turmaId, data, de, para})`, que grava `em: serverTimestamp()`;
  - `lerAssuntos(deISO, ateISO)`.
- Em `criarSincroniaPortal`:
  - a `memoria` ganha `acessosEquipe`, `portalEquipe` e `portalProfessor`;
  - o `calcular` passa a montá-los;
  - os recusados de `acessosEquipe` seguem o mesmo esquema dos de `acessos`;
  - `aoAbrir` junta trocas e presenças (cada um isolado em `.catch` para não derrubar o resto, como os pagamentos);
  - novos `ouvirTrocas(aoMudar)` e `ouvirPresencasProfessor(aoMudar)`, no mesmo padrão de `ouvirAvisosPagamento`.
- Em `index.js`: `store.pararTrocas` e `store.pararPresencasProf` ligados como `pararAvisosPagamento`.

- [ ] **Passo 1: escrever os testes que falham:**
  - com um professor com e-mail, `aposSalvar` grava `acessosEquipe/<email>`, `portalEquipe/atual` e `portalProfessor/<id>`;
  - sem e-mail, só grava `portalEquipe`;
  - `aoAbrir` com uma troca pendente muda `aulasDadas` e salva;
  - `aoAbrir` com `presencasProfessorPendentes` rejeitando (regra ausente) ainda grava o espelho.
- [ ] **Passo 2:** rodar `node --test tests/portal-sincronia.test.mjs`. **Esperado:** FALHA.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`. **Esperado:** PASSA.

### Tarefa 6: Análise da foto compartilhada, com convidado

**Arquivos:**
- Criar: `js/ui/analise-foto.js` (sai de `abrirAnalise` e `aprenderDaFoto` de `js/telas/checkins.js`)
- Criar: `css/analise-foto.css`, com as regras `.analise-foto`, `.af-*`, `.rec-*` e `.sug` movidas de `css/admin.css`; o `index.html` passa a carregar esse arquivo
- Modificar: `js/telas/checkins.js` (usa o módulo novo), `index.html`
- Testes: `tests/analise-fonte.test.mjs` para a função pura `fonteDoPainel`; a interface é conferida no navegador

**Interfaces que esta tarefa produz:**
- `abrirAnalise(fonte, turma, data, foto, pronto, { guardar, aoGuardar })`, com o mesmo comportamento de hoje. A `fonte` é:
  ```
  { modo, alunos, professores, checkins, turmas, rostos: Map,
    prospectsDaAula: [{id, nome}], nomesConvidados: string[],
    registrar({ lancar: [{alunoId, origem}], convidados: [{nome, prospectId?}] }) -> boolean,
    salvarFoto(registro) -> Promise, aprender(lista) -> Promise, professorId? }
  ```
- `fonteDoPainel(store, turma, data) -> fonte`:
  - `registrar` faz push dos check-ins, chama `registrarConvidados` e `prospectsDeConvidados`, e depois `store.salvar()`;
  - `aprender` usa `salvarRosto` de `nuvem/dados.js`.
- **Convidado na interface:**
  - no select de cada rosto entra o optgroup "Convidado", com os `prospectsDaAula` ("Nome · experimental") e "Convidado (digitar nome)";
  - escolhendo "digitar", aparece um `<input list>` com `datalist` dos `nomesConvidados`;
  - abaixo da sugestão por frequência, o botão "+ Convidado sem rosto na foto" acrescenta uma linha de nome;
  - o rosto do convidado não é aprendido.
- O botão final conta presenças e convidados: "Registrar 8 presenças e 1 convidado".

- [ ] **Passo 1: escrever o teste que falha.** `fonteDoPainel(store, turma, data).prospectsDaAula` traz só os prospects com `etapa === "experimental"`, `experimental.turmaId === turma.id` e `experimental.data === data`.
- [ ] **Passo 2:** rodar o teste. **Esperado:** FALHA.
- [ ] **Passo 3:** extrair e implementar.
- [ ] **Passo 4:** rodar `npm test`. **Esperado:** PASSA.
- [ ] **Passo 5: conferir no navegador** (preview `gb-admin`, porta 8767, sem login, store de exemplo montada em memória como na conferência do Financeiro):
  - abrir a análise com uma foto qualquer e o detector carregado;
  - escolher "Convidado" e digitar o nome;
  - registrar e conferir: `d.convidados` com 1 item e check-ins gravados sem duplicar.

### Tarefa 7: Painel (Professores, Escala, menu e sino)

**Arquivos:**
- Modificar:
  - `js/telas/gestao.js` (formulário do professor);
  - `js/menu.js` (item `escala` em "Gestão acadêmica", depois de "Professores", com o ícone de agenda);
  - `js/app.js` (`pendencias`);
  - `js/telas/index.js` (`registrar("escala", ...)`).
- Criar: `js/telas/escala.js`
- Testes:
  - `tests/menu.test.mjs` (o item existe);
  - `tests/escala.test.mjs`, com `pendenciasEquipe(d, hojeISO, agoraMs)` em `js/logica/escala.js`, que devolve `{ trocasRecentes, semProfessor }`.

**Comportamento:**
- **Formulário do professor:**
  - **E-mail de acesso:** opcional. O formulário recusa e-mail repetido em outro professor (ponto de atenção 5).
  - **Programas:** chips GB1, GB2 e Kids. Grava `email` (minúsculo, aparado) e `programas`.
  - Na lista de professores, quem não tem programas mostra a pill "sem programas".
- **Escala:**
  - seletor de semana (segunda a domingo) e colunas por dia;
  - cada aula mostra horário, programa e um select com os `professoresHabilitados` mais "Em aberto";
  - aula em aberto em vermelho; aula trocada mostra "trocou: X → Y";
  - aula que já passou fica sem select;
  - trocar o select chama `definirProfessorDaAula`, depois `store.salvar()` e `nuvem.gravarTroca({..., de: "painel"})`; a falha da nuvem só gera log;
  - o assunto extra aparece em cada aula, lido uma vez por `lerAssuntos`.
- **Sino:**
  - "N troca(s) de professor nos últimos 2 dias", para trocas com `trocadoEm` nas últimas 48h, levando a `escala`;
  - "N aula(s) sem professor até amanhã", levando a `escala`;
  - "N convidado(s) com 3 aulas: hora de fechar a matrícula", para prospects com `origem "Convidado"` e etapa `experimental`, levando a `prospects`.

- [ ] **Passo 1: escrever os testes que falham.** `pendenciasEquipe`:
  - conta a aula em aberto de amanhã;
  - ignora a aula em aberto de ontem;
  - conta a troca de 1h atrás;
  - ignora a troca de 3 dias atrás.

  Em `menu.test.mjs`, o menu contém `data-rota="escala"` (ou o atributo que o teste atual já usa).
- [ ] **Passo 2:** rodar os testes. **Esperado:** FALHA.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar `npm test`. **Esperado:** PASSA.
- [ ] **Passo 5: conferir no navegador** com os dados de exemplo:
  - salvar os programas de um professor;
  - na Escala, passar uma aula para "Em aberto";
  - ver o vermelho e o sino;
  - em Financeiro › Professores, a aula aparece em "sem professor".

### Tarefa 8: Estrutura do /professor (login e estado)

**Arquivos:**
- Criar:
  - `professor/index.html` (cópia do `aluno/index.html`, com título "Portal do Professor", carregando `../css/aluno.css`, `../css/analise-foto.css` e `../css/professor.css`);
  - `css/professor.css`;
  - `js/professor/firebase.js` (instância `"professor"`);
  - `js/professor/nuvem.js`;
  - `js/professor/app.js`;
  - `js/professor/estado.js`;
  - `js/logica/portal-professor.js`.
- Modificar: `js/aluno/entrar.js`. Passa a ler o rótulo, a frase e a chave de tentativas em `ctx.textos` (padrão = os textos do aluno) e a usar `ctx.iniciar` em "Já confirmei", em vez de importar `./app.js`.
- Testes: `tests/portal-professor.test.mjs`

**Interfaces que esta tarefa produz:**
- `js/professor/nuvem.js`:
  - autenticação igual ao aluno;
  - `lerAcesso(email)` lendo `acessosEquipe`;
  - `lerAcademia`;
  - `ouvirEquipe(cb, erro)`;
  - `ouvirMeuEspelho(professorId, cb, erro)`;
  - `ouvirTrocas(cb, erro)`;
  - `ouvirAssuntos(cb, erro)`;
  - `gravarTroca(...)`;
  - `gravarAssunto(...)`;
  - `enviarPresenca({turmaId, data, professorId, alunoIds, convidados})`;
  - `fotoDaAula(turmaId, data)`;
  - `salvarFotoAula(registro)`;
  - `lerRostos()`, que devolve `Map`;
  - `salvarRosto(id, dados)`.
- `montarEstadoProfessor({ equipe, espelho, trocas, assuntos, pedidos }, professorId, hojeISO)` devolve:
  - `minhasAulas`: próximos 28 dias em que `dono === professorId`, aplicando as trocas por cima da escala do espelho;
  - `abertas`: aulas em aberto que ele está habilitado a dar;
  - `aulaDeHoje`: a próxima de hoje ou a mais recente de hoje;
  - `presentes(turmaId, data)`, que junta as presenças do espelho com os pedidos dele ainda não juntados.
- `app.js`:
  - mesmo fluxo do aluno, com as situações e o `iniciar`;
  - `TELAS = ["inicio", "agenda", "aula", "perfil"]`.

- [ ] **Passo 1: escrever os testes que falham.** Em `montarEstadoProfessor`:
  - a troca `para: "p2"` tira a aula de `minhasAulas` de p1 e põe na de p2;
  - a troca `para: null` põe a aula em `abertas` para quem é habilitado e não para um professor só Kids;
  - aula de ontem não aparece em `minhasAulas`.
- [ ] **Passo 2:** rodar `node --test tests/portal-professor.test.mjs`. **Esperado:** FALHA.
- [ ] **Passo 3:** implementar. O `/aluno` continua igual: conferir rodando `tests/portal-aluno.test.mjs`.
- [ ] **Passo 4:** rodar `npm test`. **Esperado:** PASSA.

### Tarefa 9: Telas do /professor

**Arquivos:**
- Criar: `js/professor/telas/inicio.js`, `agenda.js`, `aula.js`, `perfil.js`
- Modificar: `css/professor.css`

**Comportamento:**
- **Início:**
  - cartão da próxima aula: dia, horário, programa, "GB1 sem. 13" e os temas de `temaDaAula` (montando `d` com `cronograma`, `config.ancoras` do espelho), o assunto extra e o botão **Foto da aula**;
  - lista "Aulas em aberto que você pode pegar", com o botão **Pegar** (`gravarTroca` com `para` = eu);
  - **Pegar** pede confirmação antes de gravar.
- **Agenda:**
  - 28 dias agrupados por semana;
  - cada aula tem **Passar aula**, que abre uma folha com os habilitados (sem ele) e "Deixar em aberto", e confirma antes;
  - cada aula tem **Assunto extra**, com textarea de até 200 caracteres;
  - nenhuma aula passada aparece (ponto de atenção 3).
- **Aula** (`#aula/turmaId/data`):
  - temas, assunto e a lista de alunos com etiquetas (Primeira aula · Pronto p/ graduar · Sumido · Aniversário);
  - **Se não há foto** (`fotoDaAula` vazio): botão **Foto da aula**, que abre o arquivo da câmera (`accept="image/*" capture="environment"`), comprime como o painel e chama `abrirAnalise(fonteDoProfessor(...))`:
    - `registrar` chama `enviarPresenca`;
    - `salvarFoto` chama `salvarFotoAula`;
    - `aprender` chama `salvarRosto`;
    - `rostos` vêm de `lerRostos()`;
    - `nomesConvidados` vêm do espelho.
  - **Se há foto:** mostra a foto, os presentes e o botão **Compartilhar**:
    - `navigator.share({ files: [File jpeg], text: "GB1 · 19h · sem. 13 · Prof. Rafael" })` quando `navigator.canShare({files})`;
    - senão, baixa o JPEG.
- **Perfil:** nome, programas, e-mail e "Sair".

- [ ] **Passo 1:** implementar as telas. Elas reaproveitam `esc`, `abrirFolha`, `perguntar` e `toast` de `js/aluno/ui/util.js` e a navegação de `js/professor/app.js`.
- [ ] **Passo 2: conferir no navegador** em `http://localhost:8767/professor/`, montando cada tela com um `ctx.estado` falso feito por `montarEstadoProfessor` sobre os dados de exemplo, como foi feito na conferência do Financeiro:
  - **Início:** mostra a próxima aula com os temas;
  - **Passar aula:** "Deixar em aberto" chama o `gravarTroca` falso com `para: null`;
  - **Aula sem foto:** o botão Foto da aula abre a análise;
  - **Aula com foto:** aparece Compartilhar;
  - **Celular:** largura de 375 px sem rolagem lateral.
- [ ] **Passo 3:** rodar `npm test`. **Esperado:** PASSA.

### Tarefa 10: Documentação e fechamento

**Arquivos:**
- Modificar: `docs/SISTEMA.md`, `docs/PRIORIDADES.md`, `docs/PUBLICAR.md` (se lista as pastas publicadas, incluir `professor/`), `vercel.json` e `firebase.json` (se listam rotas ou pastas).

**O que atualizar:**
- **`docs/SISTEMA.md`:**
  - seção nova "Portal do professor (`/professor`)";
  - as coleções novas na tabela;
  - a Escala nas telas;
  - convidado na presença pela foto;
  - os itens novos do sino.
- **`docs/PRIORIDADES.md`:** N7 com "Entrega 1 feita em 08/12/2026 (local, sem commit)" e o que falta (entregas 2 e 3).

- [ ] **Passo 1:** atualizar os documentos.
- [ ] **Passo 2:** rodar `npm test`. **Esperado:** PASSA, com 0 falhas.
- [ ] **Passo 3:** avisar o dono de que é preciso fazer o deploy das regras (`firebase deploy --only firestore:rules`) antes de testar o /professor de verdade, e de que nada foi commitado.
