# BJJ Core multiacademia: plano de implementação

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: superpowers:subagent-driven-development (recomendado) ou superpowers:executing-plans, tarefa por tarefa. Os passos usam caixas (`- [ ]`) para acompanhar o andamento.

**Objetivo:** cada academia num espaço próprio do Firebase (`academias/{id}/...`), com painel de dono do BJJ Core, convites, limite de alunos e a GB Sobradinho migrada.

**Arquitetura:** a estrutura de "baldes" de hoje continua igual, mas cada caminho do Firestore passa a começar por `academias/{academiaId}`. Esse prefixo é montado num lugar só (`caminho()`), a partir da academia de quem entrou (`membros/{uid}` para a equipe, `acessos/{email}` para o aluno). As regras do banco isolam as academias. O painel de dono é a tela `#bjjcore`.

**Tecnologia:** JS puro em módulos, sem build; Firebase Auth e Firestore 10.12.2 (gstatic); testes com `node --test tests/*.test.mjs`.

**Desenho:** `docs/superpowers/specs/2026-12-05-multiacademia-design.md`

## Restrições gerais
- **Sem commit e sem push** (o Leandro testa no computador antes). Cada tarefa termina com os testes passando, sem `git commit`.
- Testes com `fail 0` ao fim de cada tarefa; seguir TDD (o teste falha antes do código).
- Manter o final de linha de cada arquivo (CRLF ou LF). Nada de mexer em arquivo por shell com acentos: usar Edit/Write.
- Português do dia a dia nos textos das telas e nos comentários.
- **Regras em duas fases:**
  - a **fase 1** (`firestore.rules`) acrescenta o espaço novo e mantém o antigo funcionando igual. O app publicado continua funcionando; o local testa numa academia de teste;
  - a **fase 2** (`firestore.rules.fase2`, publicada só depois da migração aprovada) tira o espaço antigo.
- Quem roda `firebase deploy` é o Leandro.
- **Sem Java neste computador:** as regras são testadas pelo texto (`tests/regras-*.test.mjs`), mais a lista de conferência do Task 3. O emulador fica opcional, se o Leandro aprovar instalar o Java.
- Demonstração (sem Firebase, `localStorage`) continua funcionando como hoje, sem academia.
- Superadmin = UID `Uhr6XYnS5jcaLEB05MaJFW11Msu1` (o Leandro), igual nas regras e no app.

## Foco da revisão
1. **Academia suspensa no meio do uso:** quem estiver com o painel aberto deve parar de gravar e ver "Acesso suspenso", não ficar com erro mudo a cada salvar.
2. **E-mail de aluno já usado em outra academia:** a regra recusa e o painel mostra "Esse e-mail já está em uso no BJJ Core", sem revelar a academia e sem perder o resto do cadastro salvo.
3. **Convite para quem já é membro de outra academia:** a pessoa entra e vê a mensagem de "e-mail sem acesso", não uma tela quebrada nem a outra academia.
4. **Recarregar a página no meio da migração:** rodar de novo não pode duplicar nem perder dados (a cópia é idempotente, por id).
5. **Mensalidade de competência sem ano válido** (dado antigo malformado): vai para `mensalidades-0000`, não some.

---

### Task 1: Lógica da academia (caminhos, limite, convite)

**Arquivos:**
- Criar: `js/logica/academia.js`
- Teste: `tests/academia.test.mjs`

**Interfaces (produz):**
- `SUPERADMIN_UID: string`
- `emAcademia(academiaId: string, ...partes: string[]): string[]` → `["academias", id, ...partes]`; lança `Error("Sem academia")` se o id vier vazio.
- `definirAcademiaAtual(id: string|null): void` e `academiaAtual(): string|null`
- `caminho(...partes: string[]): string[]` → `emAcademia(academiaAtual(), ...partes)`
- `idDaAcademia(nome: string): string` → slug minúsculo sem acento (`"GB Sobradinho"` → `"gb-sobradinho"`), no máximo 40 caracteres.
- `contarAtivos(alunos: object[]): number` → só `status === "ativo"`.
- `situacaoDoLimite(ativos: number, limite: number): { nivel: "ok"|"aviso"|"cheio", restantes: number }`; aviso a partir de 90%; `cheio` quando `ativos >= limite`; limite inválido ou 0 → `ok` com `restantes: Infinity`.
- `decidirEntrada({ superadmin, emailVerificado, membro, convite, academia }): { tipo: "painel"|"aceitar"|"verificar"|"suspensa"|"semAcesso"|"bjjcore", academiaId?: string }`
- `membroDoConvite(convite, { uid, email, nome }): { academiaId, papel, email, nome }`
- `mensagemConvite({ email, academia, papel }): string` (texto para copiar e mandar)

- [ ] **Passo 1: testes que falham** (`tests/academia.test.mjs`):
  - `emAcademia("gb", "painel", "alunos")` → `["academias","gb","painel","alunos"]`; `emAcademia("", "x")` lança.
  - `caminho("rostos")` depois de `definirAcademiaAtual("a1")` → `["academias","a1","rostos"]`.
  - `idDaAcademia("GB Sobradinho")` → `"gb-sobradinho"`; `idDaAcademia("  Alliance – Asa Sul! ")` → `"alliance-asa-sul"`.
  - `contarAtivos([{status:"ativo"},{status:"trancado"},{status:"ativo"}])` → 2.
  - `situacaoDoLimite(134,150)` → `{nivel:"ok",restantes:16}`; `(135,150)` → `aviso, 15`; `(150,150)` → `cheio, 0`; `(160,150)` → `cheio, 0`; `(10,0)` → `ok, Infinity`.
  - `decidirEntrada`:
    - `{superadmin:true, membro:null}` → `bjjcore`;
    - superadmin com membro de academia ativa → `painel` com `academiaId` (o Leandro é dono da gb-sobradinho também);
    - `{emailVerificado:false}` sem membro, com convite → `verificar`;
    - membro com academia `suspensa` → `suspensa`;
    - sem membro, convite válido e e-mail verificado → `aceitar`;
    - sem nada → `semAcesso`.
  - `membroDoConvite({academiaId:"a1",papel:"equipe",nome:"Ana"}, {uid:"u1",email:"Ana@X.com"})` → `{academiaId:"a1",papel:"equipe",email:"ana@x.com",nome:"Ana"}`.
  - `mensagemConvite({email:"ana@x.com", academia:"GB Sobradinho", papel:"equipe"})` contém `admin.bjjcore.com.br`, `ana@x.com` e `Primeiro acesso`.
- [ ] **Passo 2:** `node --test tests/academia.test.mjs` → falha (módulo não existe).
- [ ] **Passo 3:** implementar `js/logica/academia.js` (puro, sem Firebase).
- [ ] **Passo 4:** `npm test` → `fail 0`.

### Task 2: Mensalidades separadas por ano

**Arquivos:**
- Modificar: `js/logica/baldes.js` (`chaveDe`)
- Teste: `tests/baldes.test.mjs` (acrescentar)

**Interfaces:** `chaveDe("mensalidades", {competencia:"2026-11"})` → `"mensalidades-2026"`; competência inválida → `"mensalidades-0000"`. `colecaoDe` já separa pelo `-`.

- [ ] **Passo 1: testes que falham:**
  - `chaveDe` acima;
  - `paraDocs` com mensalidades de 2025 e 2026 gera `mensalidades-2025` e `mensalidades-2026`;
  - `deDocs(paraDocs(d))` devolve as mesmas mensalidades (ida e volta);
  - `diferencas` de uma mensalidade nova de 2026 grava só em `mensalidades-2026`.
- [ ] **Passo 2:** rodar → falha.
- [ ] **Passo 3:** mudar `chaveDe`.
- [ ] **Passo 4:** `npm test` → `fail 0`. Se algum teste antigo esperava o documento `mensalidades`, atualizar para o novo nome e anotar o motivo no ledger.

### Task 3: Regras do banco: fase 1 (acrescenta, não tira)

**Arquivos:**
- Modificar: `firestore.rules` (fase 1)
- Criar: `firestore.rules.fase2` (versão final, sem o espaço antigo)
- Criar: `docs/conferencia-regras.md` (a lista de conferência manual)
- Teste: `tests/regras-academias.test.mjs`

**O que a fase 1 acrescenta** (o que já existe fica igual):
- funções `superadmin()`, `membroDe()` (get `membros/{uid}`), `academiaAtiva(a)`, `membro(a)`, `dono(a)`, `alunoDa(a)` (`acessos/{email}.academiaId == a`);
- `match /academias/{a}`: lê `membro(a) || alunoDa(a) || superadmin()`; grava só o superadmin;
- `match /academias/{a}/painel/{doc}`: lê e grava `membro(a) || superadmin()`, com o mesmo `nomeOk` (mais `mensalidades-[0-9]{4}`);
  - `config` e `usuarios`: grava só `dono(a) || superadmin()`;
  - `alunos`: `request.resource.data.itens.size() <= get(academias/a).data.plano.limiteAlunos * 2 + 50`;
- `academias/{a}/rostos`, `fotos`, `resumo`: as mesmas validações de hoje, com `membro(a)` no lugar de `permitido()` e os `get(...)` apontando para `academias/$(a)/painel/...`;
- portal dentro da academia (`portal`, `portalGrade`, `portalAulas`, `diarios/...`, `checkinsAluno`, `inscricoesAluno`): as mesmas regras de hoje, trocando `aluno()` por `alunoDa(a)` e os caminhos para dentro de `academias/$(a)`;
- `membros/{uid}`:
  - lê a própria pessoa, o `dono(dela)` e o superadmin;
  - cria a própria pessoa só com e-mail verificado e `convites/{email}` existente, copiando `academiaId` e `papel` do convite, e só se ainda não tiver membro (`!exists`);
  - apaga o `dono(da academia do membro)` ou o superadmin;
  - grava qualquer um o superadmin;
- `convites/{email}`: cria o superadmin, ou o `dono(a)` com `papel == "equipe"`; lê a própria pessoa (e-mail igual), o dono da academia e o superadmin;
- `acessos/{email}`:
  - mantém o que já existe;
  - acrescenta: membro ou dono cria se `!exists` com `academiaId == sua academia`, ou altera se `resource.data.academiaId == sua academia`;
  - se a conta tiver `membros` **e** `acessos`, os dois têm a mesma academia.

**Fase 2** (`firestore.rules.fase2`): igual à fase 1, mas sem os `match` antigos da raiz (`painel`, `rostos`, `fotos`, `portal`, `portalGrade`, `portalAulas`, `checkinsAluno`, `inscricoesAluno`) e sem `permitido()`, mantendo só `match /diarios/{alunoId}/{caminho=**}` com leitura e exclusão pelo próprio aluno (para a cópia do diário). O superadmin também lê e apaga tudo o que for antigo.

- [ ] **Passo 1: testes de texto que falham** (`tests/regras-academias.test.mjs`):
  - existe `function superadmin()` com o UID;
  - `match /academias/{a}/painel/{doc}` exige `membro(a)`;
  - `config` e `usuarios` exigem `dono(a)`;
  - existe o teto de itens de `alunos` com `limiteAlunos * 2 + 50`;
  - `membros/{uid}` só nasce com `exists(.../convites/$(request.auth.token.email))`, `email_verified == true` e `!exists(.../membros/$(request.auth.uid))`;
  - `convites` do dono exige `papel == 'equipe'`;
  - `alunoDa(a)` compara `academiaId == a`;
  - academia suspensa: `academiaAtiva(a)` exige `status == 'ativa'`;
  - a fase 2 não tem `match /painel/{doc}` nem `function permitido()`;
  - a fase 1 continua com os `match` antigos (o app no ar não pode quebrar);
  - nenhuma regra `if true`.
- [ ] **Passo 2:** rodar → falha.
- [ ] **Passo 3:** escrever as regras e a lista `docs/conferencia-regras.md`:
  - academia A não lê B;
  - suspensa bloqueia;
  - aluno de A não lê B;
  - convite cria só na academia certa;
  - segundo convite recusado;
  - equipe não grava config;
  - e-mail de aluno de outra academia recusado.
- [ ] **Passo 4:** `npm test` → `fail 0` (os testes antigos de regras continuam passando na fase 1).

### Task 4: Caminhos da academia nas camadas do Firebase (painel e equipe)

**Arquivos:**
- Modificar: `js/nuvem/painel.js`, `js/nuvem/dados.js`, `js/nuvem/portal.js`
- Criar: `js/nuvem/academias.js` (`lerMembro(uid)`, `lerConvite(email)`, `aceitarConvite(membro)`, `lerAcademia(id)`, `criarConvite(email, dados)`, `apagarMembroPorEmail(academiaId, email)`, `gravarResumo(alunosAtivos)`)
- Teste: `tests/nuvem-caminhos.test.mjs`

**Interfaces (consome):** `caminho(...)` e `emAcademia(...)` do Task 1.

- [ ] **Passo 1: teste que falha.** Lê o texto dos três arquivos de `js/nuvem/` e confere que:
  - nenhuma chamada usa `doc(db, "painel"`, `collection(db, "painel"`, `"rostos"`, `"fotos"`, `"portal"`, `"portalGrade"`, `"portalAulas"`, `"checkinsAluno"` ou `"inscricoesAluno"` direto na raiz;
  - todas passam por `...caminho(`.
  - (Teste de texto, como o `publicacao.test.mjs`; a camada do Firebase não roda no Node.)
- [ ] **Passo 2:** rodar → falha.
- [ ] **Passo 3:** trocar todos os caminhos por `...caminho(...)`. `acessos` continua na raiz e ganha `academiaId` (vem do espelho, Task 8).
  - `semearSeVazio` vira `prepararAcademiaSeVazia(gerarIniciais)`: se `academias/{id}/painel/meta` não existe, grava os dados iniciais **sem exemplos** (Task 9 define `dadosIniciaisAcademia`) e o `meta`.
  - Até o Task 9, ele usa `semExemplos(gerarDados(hoje))`.
- [ ] **Passo 4:** `npm test` → `fail 0`.

### Task 5: Entrada no painel pelo membro (sem `USERS`)

**Arquivos:**
- Modificar: `js/telas/index.js`, `js/logica/validar-nuvem.js`, `js/nuvem/config.js` (sai o `USERS`), `js/telas/login.js` (Primeiro acesso e Confirmar e-mail), `js/nuvem/firebase.js` (`criarConta`, `reenviarVerificacao`, `conferirVerificacao`, como no `js/aluno/nuvem.js`)
- Teste: `tests/nuvem.test.mjs` (atualizar `modoInicial`), `tests/academia.test.mjs` (já cobre `decidirEntrada`)

**Interfaces:**
- `modoInicial({ configurado, usuario })` → `"demo"` sem Firebase; `"login"` sem usuário; `"entrar"` com usuário (a decisão fina é o `decidirEntrada`).
- Em `index.js`, `abrirPainelLogado(fb, usuario)`:
  1. lê o membro, o convite e a academia;
  2. chama `decidirEntrada`;
  3. conforme o resultado: `aceitar` → `aceitarConvite` e segue; `verificar` → tela de confirmar e-mail; `suspensa` → tela "Acesso suspenso. Fale com o BJJ Core."; `semAcesso` → login com o aviso; `bjjcore` → abre só a tela `#bjjcore` (Task 9); `painel` → `definirAcademiaAtual(id)` e segue o fluxo de hoje.
- O nome e o sexo da saudação vêm de `usuarios` (`usuarioDaSaudacao`), não mais do `USERS`.
- `store.academia = { id, nome, plano, status }` (lido de `academias/{id}`) fica disponível para as telas (o Task 7 usa).
- **Marca BJJ Core no login:**
  - criar `img/bjjcore.svg` (marca em texto, "BJJ Core", vermelho e grafite);
  - o padrão de `academiaLembrada()` em `js/ui/logo.js` passa a ser a marca BJJ Core (nome "BJJ Core");
  - a logo da academia só aparece no login quando o aparelho já lembra uma academia (`lembrarAcademia`, chamado depois de entrar);
  - teste em `tests/marca-aluno.test.mjs` ou novo: sem nada lembrado, `academiaLembrada()` devolve a marca BJJ Core.
- **Suspensa durante o uso:** se uma gravação voltar `permission-denied`, relê a academia; se estiver suspensa, mostra a tela de suspensa (Foco 1).

- [ ] **Passo 1:** atualizar `tests/nuvem.test.mjs` para a nova `modoInicial` (falha) e acrescentar um teste de texto: `index.js` não importa mais `USERS`, e `config.js` não exporta `USERS`.
- [ ] **Passo 2:** rodar → falha.
- [ ] **Passo 3:** implementar. O login do painel ganha Primeiro acesso e Confirmar e-mail no mesmo padrão do `js/aluno/entrar.js` (mínimo de 8 caracteres e a mensagem `mensagemDeErroLogin`).
- [ ] **Passo 4:** `npm test` → `fail 0`.

### Task 6: Equipe pela tela Permissões (convites) e menu pelo perfil

**Arquivos:**
- Modificar: `js/telas/admin.js` (`formUsuario`, `permissoes`), `js/menu.js` / `js/app.js` (esconder telas pelo perfil)
- Criar: `js/logica/equipe.js`
- Teste: `tests/equipe.test.mjs`

**Interfaces:**
- `papelDoPerfil(perfilId): "dono"|"equipe"` (perfil `admin` → `dono`).
- `telasDoPerfil(perfis, perfilId): Set<string>` (pela matriz de hoje).
- `perfilDoEmail(usuarios, email): string|null`.

- [ ] **Passo 1: testes que falham:**
  - `papelDoPerfil("admin")` → `"dono"`, `("recepcao")` → `"equipe"`;
  - `telasDoPerfil` com a matriz de exemplo devolve só as telas marcadas;
  - `perfilDoEmail` ignora maiúsculas e usuário inativo.
- [ ] **Passo 2:** rodar → falha.
- [ ] **Passo 3:** implementar:
  - salvar um usuário ativo com e-mail novo chama `criarConvite` (papel pelo perfil) e mostra a mensagem pronta (`mensagemConvite`) com o botão Copiar;
  - desativar um usuário chama `apagarMembroPorEmail`;
  - o menu esconde as telas que o perfil do usuário logado não vê;
  - o dono e o superadmin veem tudo;
  - **só no modo painel:** na demonstração nada disso aparece.
- [ ] **Passo 4:** `npm test` → `fail 0`.

### Task 7: Limite de alunos do plano

**Arquivos:**
- Modificar: `js/telas/index.js` (grava o resumo após salvar), `js/telas/alunos.js` (bloqueio do Novo aluno e do cadastro kids), `js/telas/dashboard.js` (aviso)
- Teste: `tests/academia.test.mjs` (já cobre a conta), `tests/limite-tela.test.mjs`

**Interfaces (consome):** `contarAtivos`, `situacaoDoLimite`, `gravarResumo`. A academia lida no login fica em `store.academia` (`{ id, nome, plano, status }`).

- [ ] **Passo 1: teste que falha:**
  - `textoDoLimite(situacao, limite)` (novo, em `js/logica/academia.js`): `aviso` → `"Faltam 15 vagas no seu plano (135 de 150)."`, `cheio` → `"Seu plano chegou a 150 alunos ativos. Para cadastrar mais, fale com o BJJ Core."`, `ok` → `""`;
  - teste de texto: `alunos.js` usa `situacaoDoLimite` antes de abrir o formulário de aluno novo.
- [ ] **Passo 2:** rodar → falha.
- [ ] **Passo 3:** implementar:
  - aviso no Dashboard e em Alunos com `aviso` ou `cheio`;
  - o botão Novo aluno fica desabilitado com `cheio`, com o texto;
  - `gravarResumo` quando o número de ativos muda;
  - nada disso na demonstração.
- [ ] **Passo 4:** `npm test` → `fail 0`.

### Task 8: Portal do aluno dentro da academia

**Arquivos:**
- Modificar: `js/aluno/nuvem.js` (todos os caminhos com a academia do acesso), `js/aluno/app.js` / `js/aluno/estado.js` (`definirAcademiaAtual(acesso.academiaId)` antes de ler), `js/logica/portal.js` (`espelhoAcesso` com `academiaId`), `js/logica/portal-sincronia.js` (acessos com academia; trata a recusa), `js/telas/alunos.js` (mensagem do e-mail em uso)
- Criar: `js/aluno/migrar-diario.js`
- Teste: `tests/portal.test.mjs`, `tests/portal-sincronia.test.mjs` (atualizar), `tests/portal-caminhos.test.mjs` (texto, como no Task 4)

**Interfaces:**
- `espelhoAcesso(aluno, academiaId)` → `{ alunoId, nome, ativo, academiaId }`.
- `criarSincroniaPortal({ store, nuvem, hoje, academiaId })`.
- `migrarDiarioAntigo(alunoId)`: se `diarios/{alunoId}` antigo (raiz) existir, copia as aulas, as metas e os pesos para `academias/{a}/diarios/{alunoId}` e apaga o antigo. Roda uma vez, no primeiro acesso.
- Acesso **sem `academiaId`** (antigo, antes da migração): o portal mostra "O portal está sendo atualizado. Tente de novo em alguns minutos."
- O login do portal (`js/aluno/entrar.js`) usa a mesma marca BJJ Core como padrão (Task 5); depois de entrar, `lembrarAcademia` com a academia do aluno.

- [ ] **Passo 1: testes que falham:**
  - `espelhoAcesso` com `academiaId`;
  - a sincronia grava acessos com `academiaId`;
  - recusa (`permission-denied`) de um acesso marca o aluno com `emailEmUso: true` no retorno, sem parar as outras gravações;
  - teste de texto: `js/aluno/nuvem.js` não usa caminhos de academia na raiz (só `acessos` e o `diarios` antigo, dentro de `migrar-diario.js`).
- [ ] **Passo 2:** rodar → falha.
- [ ] **Passo 3:** implementar; na ficha do aluno, mostrar "Esse e-mail já está em uso no BJJ Core" quando `emailEmUso`.
- [ ] **Passo 4:** `npm test` → `fail 0`.

### Task 9: Painel de dono do BJJ Core (`#bjjcore`)

**Arquivos:**
- Criar: `js/telas/bjjcore.js`, `js/logica/bjjcore.js`
- Modificar: `js/nuvem/academias.js` (`listarAcademias()`, `criarAcademia(dados)`, `mudarStatus(id, status)`, `mudarPlano(id, plano)`, `lerResumo(id)`), `js/telas/index.js` (registra a rota só para o superadmin), `js/menu.js` (item "BJJ Core" só para o superadmin), `js/app.js` (faixa "Você está vendo a academia X como BJJ Core")
- Teste: `tests/bjjcore.test.mjs`

**Interfaces:**
- `dadosIniciaisAcademia(gerar: (hoje) => dados, { nome, cidade }): dados` → sem exemplos, sem turmas, professores e eventos de exemplo, com os planos, perfis e modelos padrão e `config.academia.nome` / `cidade`.
- `validarNovaAcademia({ nome, cidade, emailDono, limiteAlunos, valor, existentes })` → mensagem de erro ou `""` (nome ≥ 3, e-mail válido, limite inteiro ≥ 1, id único).
- `linhaDaAcademia(academia, resumo)` → `{ id, nome, cidade, plano, ativos, limite, situacao, status, criadaEm }`.

- [ ] **Passo 1: testes que falham:**
  - `dadosIniciaisAcademia` não tem nenhum item com `exemplo`, nem turmas ou professores, e tem planos e perfis;
  - `validarNovaAcademia` recusa um nome curto, um e-mail inválido, um limite 0 e um id repetido;
  - `linhaDaAcademia` com 135 de 150 → `situacao.nivel === "aviso"`.
- [ ] **Passo 2:** rodar → falha.
- [ ] **Passo 3:** implementar a tela:
  - lista com o alerta nos 90%;
  - "Nova academia": cria `academias/{id}`, os documentos iniciais e o convite do dono, e mostra a mensagem de convite;
  - "Suspender" / "Reativar", com confirmação;
  - "Editar plano";
  - "Entrar para suporte": `definirAcademiaAtual(id)`, recarrega o painel daquela academia com a faixa de aviso e "Sair do suporte" volta ao `#bjjcore`.
- [ ] **Passo 4:** `npm test` → `fail 0`.

### Task 10: Migração da GB Sobradinho

**Arquivos:**
- Criar: `js/logica/migracao.js`
- Modificar: `js/telas/bjjcore.js` (bloco "Migração"), `js/nuvem/academias.js` (`lerColecaoAntiga(nome)`, `gravarEmLote(caminhoBase, docs)`, `apagarColecaoAntiga(nome)`)
- Teste: `tests/migracao.test.mjs`

**Interfaces:**
- `migrarDocsPainel(docsAntigos: Record<string, object>)` → `docsNovos` (o documento `mensalidades` é dividido em `mensalidades-AAAA` pela competência; o resto é copiado igual; o `meta` ganha `migradoEm`).
- `contarItens(docs)` → `{ alunos: n, mensalidades: n, checkins: n, … }` (soma os `checkins-*` e os `mensalidades-*`).
- `conferir(antes, depois)` → `{ ok: boolean, diferencas: string[] }`.
- `acessoComAcademia(acesso, academiaId)`.

- [ ] **Passo 1: testes que falham:**
  - `migrarDocsPainel` com 3 mensalidades (2025, 2026 e uma sem competência) gera `mensalidades-2025`, `mensalidades-2026` e `mensalidades-0000`;
  - `contarItens` antes e depois dá igual;
  - rodar `migrarDocsPainel` duas vezes sobre o resultado não duplica (idempotente por id, Foco 4);
  - `conferir` acusa a diferença quando falta um item.
- [ ] **Passo 2:** rodar → falha.
- [ ] **Passo 3:** implementar o bloco na tela `#bjjcore` (só o superadmin):
  1. "Copiar dados antigos para gb-sobradinho" copia `painel`, `rostos`, `fotos`, `portal`, `portalGrade`, `portalAulas`, `checkinsAluno` e `inscricoesAluno`, e acrescenta o `academiaId` nos `acessos`;
  2. cria `membros/{uid do Leandro}` como `dono` da gb-sobradinho;
  3. mostra a tabela de conferência;
  4. libera "Apagar dados antigos" só com `ok`; esse botão pede confirmação dupla e não apaga `diarios` (cada aluno leva o próprio, Task 8).
- [ ] **Passo 4:** `npm test` → `fail 0`.

### Task 11: Documentação e conferência final

**Arquivos:** `docs/SISTEMA.md` (seção "BJJ Core multiacademia"), `docs/PUBLICAR.md` (passo a passo: regras fase 1 → testar local → push → migrar → conferir → regras fase 2)

- [ ] **Passo 1:** escrever os documentos com a ordem de publicação do desenho.
- [ ] **Passo 2:** `npm test` → `fail 0`.
- [ ] **Passo 3:** roteiro de teste local para o Leandro, em `docs/PUBLICAR.md`:
  1. publicar a fase 1;
  2. abrir `localhost:8767` e entrar (vira `#bjjcore`);
  3. criar a "Academia Teste" com um e-mail de teste;
  4. entrar com esse e-mail (Primeiro acesso);
  5. cadastrar alunos até o limite;
  6. confirmar que a GB Sobradinho no ar continua normal.
