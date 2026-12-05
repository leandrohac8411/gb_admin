# BJJ Core multiacademia: desenho

**Data:** 05/12/2026 · **Status:** para aprovação

## Por quê

O GB Admin vai ser vendido como **BJJ Core** para várias academias de jiu-jitsu. Hoje ele atende **uma** academia:
- os dados ficam num espaço só do Firebase;
- o administrador é um UID fixo nas regras e em `js/nuvem/config.js` (`USERS`).

Para vender, cada academia precisa ter os próprios dados, sem que nenhuma veja a outra. Isso é exigência de negócio e da LGPD.

Esta mudança também é a base dos próximos passos (LGPD, permissões, preço por tamanho). Ela resolve ainda o limite de 1 MB por documento apontado na análise do Codex.

## Objetivos
- Cada academia num espaço próprio do mesmo projeto Firebase (`gbadmin-48ff9`), isolado **pelas regras do banco**, não só pelo app.
- Um painel de **dono do BJJ Core** (só o Leandro) para criar academias, convidar o dono de cada uma, suspender e reativar, e acompanhar o plano.
- O limite de alunos do plano é respeitado no cadastro.
- A GB Sobradinho é migrada para o espaço novo sem perder dados e sem parar o uso.
- O portal do aluno continua funcionando, agora dentro da academia do aluno.

## Fora do escopo (próximos projetos)
- Política de privacidade, termo de uso e exclusão de dados (LGPD). Fica mais fácil depois disto.
- Cadastro de academia pela própria academia (teste grátis) e cobrança automática.
- Portal kids, check-in por QR Code e endereço próprio por academia (`aluno.bjjcore.com.br/<academia>`).

## Anti-objetivos (seria fracasso mesmo funcionando)
- Uma academia conseguir ler, por qualquer caminho, dado de outra (alunos, rostos, fotos, financeiro, portal).
- O sistema revelar que uma pessoa está em duas academias.
- Perder ou corromper dado da GB Sobradinho na migração.
- Deixar a recepção travada no meio de uma matrícula sem explicação.

## Decisões tomadas com o Leandro
1. **Entrada de academia: caminho A.** O Leandro cadastra a academia no painel de dono e o dono dela recebe um convite. Sem cadastro aberto.
2. **Cada conta pertence a uma academia só**, para todo mundo: dono, recepção, professor e aluno. **Não há seletor de academia.** O professor que dá aula em duas academias usa uma conta (e um e-mail) em cada. Para o sistema são pessoas diferentes.
3. **Login com a marca BJJ Core** em `admin.bjjcore.com.br` e `aluno.bjjcore.com.br`. Depois de entrar, tudo fica com a logo e o nome da academia, e o aparelho lembra a academia para o próximo login (já existe: `lembrarAcademia` e `academiaLembrada`).
4. **Painel de dono:** academias (lista), nova academia, suspender e reativar, e o plano de cada uma (nome, limite de alunos e valor; **cobrança manual**).
5. **Limite do plano:**
   - com **90%**, aviso ao dono da academia (e no painel de dono);
   - **no limite, o sistema bloqueia** o cadastro de aluno novo, com a mensagem para falar com o BJJ Core e mudar de plano;
   - **só alunos ativos contam** (trancado ou inativo não ocupa vaga).
6. **Arquitetura: caminho 1.** Mantém a estrutura atual (um documento por tipo de dado), dentro de um espaço por academia. As mensalidades passam a ser separadas por ano.

## Abordagens consideradas
| | Abordagem | Por que sim / não |
|---|---|---|
| **1 (escolhida)** | Mesma estrutura de "baldes", em `academias/{id}/...`, mais um registro de qual academia é cada conta | Aproveita a sincronização atual (`baldes.js`, `painel-store.js`, `nuvem/painel.js`) trocando o caminho; isolamento pelas regras; cabe em 2 a 3 semanas |
| 2 | Um documento por registro (cada aluno, cada mensalidade) | Escala mais, mas refaz toda a sincronização: o dobro do tempo e do risco |
| 3 | Um projeto Firebase por academia | Isolamento máximo, mas cada academia nova vira trabalho manual, sem painel de dono automático; o custo cresce a cada cliente |

## O desenho

### Dados (Firestore)
```
academias/{academiaId}                  ← a academia (só o dono do BJJ Core grava)
  { nome, cidade, status: "ativa"|"suspensa",
    plano: { nome, limiteAlunos, valor }, criadaEm, contato: { email } }
academias/{academiaId}/painel/{doc}     ← os mesmos "baldes" de hoje (alunos, turmas, config, meta…)
    checkins-AAAA-MM   (como hoje)
    mensalidades-AAAA  (NOVO: separadas pelo ano da competência; acaba o limite de 1 MB)
academias/{academiaId}/rostos/{pessoaId}
academias/{academiaId}/fotos/{turma_data}
academias/{academiaId}/portal/{alunoId}            ← espelho do aluno
academias/{academiaId}/portalGrade/atual
academias/{academiaId}/portalAulas/{turma_data}
academias/{academiaId}/diarios/{alunoId}/...       ← diário do aluno (só ele)
academias/{academiaId}/checkinsAluno/{id}
academias/{academiaId}/inscricoesAluno/{id}
academias/{academiaId}/resumo/atual                ← { alunosAtivos, atualizadoEm } (painel grava a cada salvar)

membros/{uid}       ← de qual academia é cada conta da EQUIPE e o papel
  { academiaId, papel: "dono"|"equipe", email, nome }
acessos/{email}     ← (como hoje) liberação do ALUNO, agora com academiaId
  { academiaId, alunoId, nome, ativo }
convites/{email}    ← convite pendente da equipe (criado pelo dono do BJJ Core ou pelo dono da academia)
  { academiaId, papel, nome, criadoEm }
```
- **Papel nas regras: "dono" ou "equipe".**
  - O **dono** da academia pode tudo dentro dela: Configurações, Permissões, convidar a equipe.
  - A **equipe** (recepção, professor) lê e grava os dados do dia a dia, mas não grava `config` nem `usuarios` e não convida ninguém.
  - Os perfis finos de hoje (tela Permissões: quais telas cada perfil vê) continuam valendo **no app**, escondendo telas pelo perfil. Não vão para as regras, porque com documentos por tipo isso não dá para fazer de forma segura.
- **Dono do BJJ Core:** a função `superadmin()` nas regras, pelo UID do Leandro (como o `permitido()` de hoje).

### Regras (firestore.rules)
- `membro(a)`: existe `membros/{uid}` com `academiaId == a` e a academia está `ativa`.
- `dono(a)`: `membro(a)` e o papel é `dono`.
- `alunoDa(a)`: e-mail verificado, `acessos/{email}.ativo == true` e `acessos/{email}.academiaId == a`.
- **Academia suspensa:** ninguém da academia lê nem grava, nem equipe nem aluno. O `superadmin()` continua acessando.
- Todo `match /academias/{a}/...` exige `membro(a)` (ou `alunoDa(a)` nas coleções do portal, com as mesmas validações de formato de hoje) ou `superadmin()`.
- `membros/{uid}`:
  - a própria pessoa lê o seu registro;
  - o dono da academia lê os da academia dele;
  - **o registro só nasce de um convite**: a pessoa logada, com e-mail verificado e um `convites/{email}` válido, cria `membros/{seu uid}` copiando `academiaId` e `papel` do convite;
  - o `superadmin()` grava qualquer um.
- `convites`: o `superadmin()` cria para qualquer academia; o `dono(a)` cria para a academia dele com papel `equipe`. Uma pessoa que já tem `membros/{uid}` não aceita outro convite (uma academia por conta).
- **Limite de alunos:**
  - o app bloqueia o cadastro de aluno novo com `resumo.alunosAtivos >= plano.limiteAlunos`;
  - como trava extra contra abuso, a regra do balde `alunos` limita o total de itens a `limiteAlunos * 2 + 50` (inclui inativos).
- `academias/{a}`: o `membro(a)` lê; só o `superadmin()` grava.
- As coleções antigas da raiz (`painel`, `rostos`, `fotos`, `portal`…) ficam **só leitura para o `superadmin()`** durante a migração. Depois de conferida, elas são apagadas e as regras delas saem.

### Convite e primeiro acesso da equipe
- Sem servidor (plano gratuito), o sistema não manda e-mail de convite sozinho. **O convite é um registro** (`convites/{email}`). Quem convida avisa a pessoa por WhatsApp ou e-mail, com uma mensagem pronta que o painel oferece para copiar: "Entre em admin.bjjcore.com.br com o e-mail X e toque em Primeiro acesso".
- O login do painel ganha **Primeiro acesso** (criar senha) e **Confirmar e-mail**, como o portal já tem. A conta só vira membro com o e-mail confirmado.
- **Uma pessoa pode ser equipe e aluna da mesma academia** (o professor que também treina). A regra exige que, se a conta tiver `membros` e `acessos`, os dois sejam da mesma academia.

### App: painel (admin)
- **Ao entrar:**
  - lê `membros/{uid}`;
  - se não existir, procura `convites/{email}`: se achar, cria o registro (aceita o convite) e entra; senão, mostra "Seu e-mail não tem acesso a nenhuma academia";
  - se a academia estiver suspensa, mostra "Acesso suspenso. Fale com o BJJ Core.";
  - `USERS` em `config.js` e o `adminAutorizado` por e-mail saem; quem decide é o registro de membro.
- **Todos os caminhos do Firestore** (`nuvem/painel.js`, `nuvem/dados.js`, `nuvem/portal.js`) passam a receber o `academiaId` e montar `academias/{id}/...`. A lógica dos baldes não muda, só o lugar onde eles moram.
- **Mensalidades por ano:** `chaveDe` em `baldes.js` passa a separar `mensalidades-AAAA`, igual aos check-ins.
- **Equipe:**
  - na tela Permissões, cadastrar um usuário com e-mail gera o convite (`convites/{email}`, papel `equipe`, ou `dono` se o perfil for administrador);
  - desativar um usuário remove o `membros` dele;
  - a saudação continua vindo de `usuarios`.
- **Menu pelo perfil:** o app esconde as telas que o perfil do usuário não vê (pela matriz da tela Permissões).
- **Limite:**
  - com 90% ou mais, um aviso no Dashboard e em Alunos para o dono;
  - no limite, "Novo aluno" (e o cadastro de criança) fica desabilitado com a mensagem;
  - a cada salvar, o painel grava `resumo/atual`.
- **Painel de dono do BJJ Core:** uma tela nova, `#bjjcore`, que só aparece para o `superadmin()`:
  - lista de academias (nome, cidade, plano, ativos/limite com alerta nos 90%, status, data de entrada);
  - "Nova academia" (cria `academias/{id}`, os documentos iniciais vazios e o convite do dono). Uma academia nova começa **sem dados de exemplo**, com os planos, perfis e modelos padrão. O limite conta alunos adultos e kids juntos;
  - "Suspender" / "Reativar";
  - "Editar plano".
  - O superadmin também consegue entrar numa academia para dar suporte. **Isso fica marcado na tela ("Você está vendo a academia X como BJJ Core")** e nunca aparece para a academia.

### App: portal do aluno
- Ao entrar, lê `acessos/{email}`, pega o `academiaId` e todos os caminhos passam a ser `academias/{id}/...`.
- O espelho (`portal-sincronia.js`) grava dentro da academia. `acessos/{email}` ganha o `academiaId`.
- **Um e-mail de aluno pertence a uma academia.** Se uma academia tentar liberar um e-mail que já é aluno de outra, o painel recusa com "Esse e-mail já está em uso no BJJ Core", sem dizer qual academia.
  - Como uma academia não pode ler os acessos das outras, quem garante isso é a regra: `acessos/{email}` só é criado se ainda não existe, ou alterado se já é da mesma academia.
  - O painel trata a recusa do banco e mostra a mensagem.
- Login com a marca BJJ Core; depois de entrar, logo e nome da academia (já lembrados no aparelho).

### Migração da GB Sobradinho
1. O Leandro cria a academia **GB Sobradinho** no painel de dono, com o id `gb-sobradinho` e o plano de 150 alunos.
2. Um botão do superadmin, **"Migrar dados antigos para gb-sobradinho"**, copia:
   - `painel/*` para `academias/gb-sobradinho/painel/*`, separando as mensalidades por ano;
   - `rostos`, `fotos`, `portal`, `portalGrade`, `portalAulas`, `diarios`, `checkinsAluno` e `inscricoesAluno` para dentro da academia;
   - `acessos` ganha o `academiaId`.
3. **Conferência automática:** a contagem de itens de cada tipo, antes e depois, aparece na tela. Só com tudo igual o botão **"Apagar dados antigos"** é liberado.
4. O Leandro vira `membros/{seu uid}` com papel `dono` da gb-sobradinho, além de superadmin.
5. Durante a migração, o painel antigo fica só leitura (uma tela "Atualizando o sistema…"). Melhor fazer fora do horário de aula.
6. **O diário dos alunos** (escrito por eles; hoje nem o painel lê) **não passa pelo superadmin.**
   - Na primeira vez que cada aluno entra no portal novo, o próprio portal copia o diário e as metas dele do caminho antigo para o novo e apaga o antigo.
   - A regra antiga continua deixando só o próprio aluno ler e apagar o dele.
   - Assim, a privacidade do diário continua igual.
7. **Pendências do celular:** antes de migrar, o painel é aberto uma vez para juntar os check-ins e as inscrições pendentes. O que ainda sobrar é copiado junto.

### Testes
- **Lógica:** testes de unidade (`node --test`), como hoje:
  - caminhos com o `academiaId`;
  - `chaveDe` das mensalidades;
  - conta do limite (90% e bloqueio, só ativos);
  - aceitar o convite;
  - conferência da migração (contagens).
- **Regras:** além dos testes de texto de hoje, testes no **emulador do Firestore** cobrindo:
  - a academia A não lê nem grava B;
  - academia suspensa bloqueada;
  - aluno só lê a própria academia;
  - convite só cria membro da academia certa;
  - conta com membro não aceita segundo convite;
  - equipe não grava `config`.
  - O emulador precisa do Java no computador. Se não tiver, instala-se o Java (com a aprovação do Leandro) ou esses casos ficam como lista manual de conferência.

### Publicação
- Ordem:
  1. regras novas que aceitam o caminho novo **e** mantêm o antigo só leitura;
  2. app novo;
  3. migração;
  4. conferência;
  5. apagar os dados antigos;
  6. regras finais, sem as coleções antigas.
- Hostinger e Vercel recebem o mesmo app (push). O `firebase deploy --only firestore:rules` continua com o Leandro.

## O que fica a critério de quem constrói
- Os nomes exatos das funções e dos módulos novos, seguindo o padrão do projeto (português, JS puro, sem build).
- O visual da tela `#bjjcore` (seguir o estilo do painel).
- Se o `resumo/atual` é gravado em todo salvar ou só quando muda o número de ativos.
- O texto exato dos avisos (curto, em português do dia a dia).
