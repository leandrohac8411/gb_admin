# Auditoria para o dono — desenho

Data: 17/12/2026 · Projeto: GB Admin / BJJ Core (`C:\xampp\htdocs\gb-admin`)

## Por que

O dono quer saber **quem está usando o sistema e quem mexeu no quê**. O gatilho foi dar acesso ao professor
Fernando e não ter como ver se ele está usando. Três frentes, nas palavras do dono:

1. **Alunos:** se estão entrando no portal, editando, usando o Diário de Tatame.
2. **Professores:** se estão se movimentando, há quanto tempo não usam, há quanto tempo não fazem o que precisam fazer.
3. **Principal:** se alguém da administração ou recepção **editar ou excluir** algo, o dono precisa saber **quem foi**.

Sucesso = o dono abre uma tela e responde em segundos "o Fernando entrou essa semana?", "quem apagou esse aluno?",
"quem mudou o valor dessa mensalidade?", "quais professores estão devendo foto/avaliação?".

## Objetivos

- Registro de **entradas** (login/abertura) no painel, portal do professor e portal do aluno.
- Registro de **ações** relevantes nos portais (professor: foto da aula, chamada/presença, avaliação, feedback,
  troca de aula, evento; aluno: check-in, edição do perfil, Diário de Tatame, inscrição em evento).
- Registro de **toda edição e exclusão feita no painel**, com quem, quando, o item, os campos que mudaram
  (antes → depois) e uma cópia do item excluído.
- Tela **Auditoria**, só para o dono (e superadmin), com: linha do tempo filtrável, resumo por pessoa
  (último acesso, quantas entradas no mês, ações) e "pendências" dos professores.

## Fora do escopo

- Impedir alguém de burlar o registro mexendo no navegador (exigiria servidor, abordagem B, descartada).
- Desfazer ações a partir da auditoria (pode vir depois; a cópia do excluído já permite restaurar à mão).
- Registrar leituras (quem *viu* qual tela) além da entrada. Só entrada e ações que gravam algo.
- Alertas por WhatsApp/e-mail.

## Anti-objetivos (seria fracasso mesmo funcionando)

- Estourar o limite grátis do Firebase (20 mil gravações/dia, 50 mil leituras/dia) ou deixar o painel lento.
- Qualquer pessoa que não seja o dono conseguir ler a auditoria — inclusive equipe/estagiário, que hoje leem todo o painel.
- Alguém conseguir apagar ou alterar um registro, ou gravar em nome de outro.
- Tela com cara de log técnico ("doc mensalidades item m123 campo pagoEm"). Tem que ler como gente:
  "Stephany marcou a mensalidade de outubro do João como paga (Pix)".
- Registrar como "edição de alguém" o que o próprio sistema faz sozinho ao abrir (gerar mensalidades do mês,
  completar perfis, sincronia do portal) — isso confundiria o dono.

## Restrições

- Custo zero: sem Blaze, sem Cloud Functions. Tudo no cliente + regra do Firestore.
- Vanilla JS, módulos ES, testes `node --test` (`npm test`), suíte sempre em fail 0.
- Visual do sistema (vermelho `#c8201b`, preto `#151517`, `--soft #efecea`), sem cara de IA, texto de tatame.
  Celular sem rolagem lateral; filtros no padrão `.chips.seg`.
- Mudança em `firestore.rules` → o dono roda `firebase deploy --only firestore:rules`.
- Testar com dados de exemplo, nunca com o banco de produção.

## Abordagens consideradas

- **A. O cliente registra (escolhida pelo dono).** Cada app grava eventos numa coleção nova; as edições do painel
  são capturadas num ponto central (`store.salvar`, que já calcula o que mudou). Regra garante só criar, em nome
  próprio, e só o dono ler. Custo zero. Limite: quem souber mexer no navegador pode deixar de registrar a própria
  ação, mas não apaga nem forja registros.
- **B. Tudo passa pelo servidor do Hostinger.** À prova de burla, mas exigiria reescrever todas as gravações e
  deixaria o sistema mais lento. Descartada.
- **C. Gatilho do Firestore (Cloud Functions).** Ideal técnico, mas exige plano pago. Descartada pela regra de custo zero.

## Como funciona (decidido)

### Onde fica

Coleção `academias/{a}/auditoria/{id}`, **um documento por evento** (append-only de verdade, sem disputa de
escrita). Campos:

```
{ em: serverTimestamp, uid, nome, papel, perfil?, // quem (papel: dono | equipe | professor | aluno; perfil: "Recepção", "Estagiário"...)
  app: "painel" | "professor" | "aluno",
  tipo: "entrou" | "editou" | "excluiu" | "criou" | "acao",
  acao?: string,                                   // ex.: "foto-aula", "chamada", "avaliacao", "diario", "checkin"
  alvo?: { colecao, id, rotulo },                  // rotulo legível: "Mensalidade 10/2026 · João Silva"
  mudancas?: [{ campo, antes, depois }],           // só em "editou"
  copia?: object,                                  // só em "excluiu": o item como era (limitado)
  pessoaId?: string }                              // professorId / alunoId, para o resumo por pessoa
```

Uma gravação do painel que mexe em vários itens vira **um único documento** com a lista de alvos (`itens: [...]`,
cada um com tipo/alvo/mudancas/copia), para não multiplicar gravações.

### Regra do Firestore

- `create`: só membro/professor/aluno da academia, com `uid == request.auth.uid`, `em == request.time`,
  `app`/`tipo` de uma lista fixa e tamanho limitado (documento ≤ ~20 KB; cópias e textos longos são cortados
  antes de gravar).
- `read`: só `dono(a)` ou `superadmin()`.
- `update`: ninguém.
- `delete`: só o dono, e só de registros com mais de 180 dias (limpeza; o próprio painel do dono apaga os velhos
  ao abrir a auditoria, em lotes pequenos).

### Entradas

- Painel, portal do professor e portal do aluno gravam `tipo: "entrou"` quando a pessoa abre o app já logada ou
  faz login — **no máximo um por pessoa por app a cada 4 horas** (marca no `localStorage`), para não encher de
  registros quem abre e fecha o celular.

### Edições e exclusões do painel

- Ponto único: o `store.salvar` ligado ao banco (`js/logica/painel-store.js`). Antes de gravar, compara
  `store.base` (como estava) com o resultado de `diferencas` (como ficou) item a item:
  item novo → `criou`; item que sumiu → `excluiu` (com cópia); item alterado → `editou` (campos antes → depois,
  ignorando campos internos como carimbos de tempo).
- **Ações do sistema não contam como edição de pessoa**: as gravações automáticas ao abrir (mensalidades do mês,
  completar perfis/modelos, sincronia do portal, resumo) são marcadas como do sistema e **não** geram registro.
  Mecanismo: um parâmetro/flag no `store.salvar` (ex.: `store.salvar({ sistema: true })`) usado nesses pontos.
  *Decisão do construtor:* o flag silencia aquele `salvar` inteiro. Isso é seguro porque as gravações automáticas
  rodam em chamadas próprias ao abrir o painel, antes de qualquer edição da pessoa; uma edição posterior cai num
  `salvar` sem flag. Se uma automática ficar pendente e cair junto com uma edição, o item vai no registro da pessoa
  — preferimos registrar a mais do que perder uma edição real.
- **Autoria só do que a pessoa mudou:** quando chega leitura nova do banco (edição de outra pessoa), `aplicar`
  substitui `store.dados` e `store.base` juntos, então o próximo diff contém só as mudanças locais. Nada a fazer.
- **Cópia do excluído (decisão do construtor):** o item inteiro, para dar para restaurar à mão, inclusive dados
  pessoais — a auditoria só é lida pelo dono, que já vê esses dados, e some em 180 dias. Campos de imagem/base64 e
  textos acima de 2 mil caracteres são trocados por "(cortado)". Se o documento passar de ~20 KB, os itens são
  divididos em vários documentos de auditoria (máx. 20 itens cada), nunca descartados.
- O rótulo legível de cada coleção (aluno, mensalidade, turma, contrato, prospect, produto, venda, graduação,
  config, usuários/perfis…) vem de uma tabela de rótulos por coleção, com fallback genérico.

### Ações nos portais

- Professor: foto da aula, chamada/presenças, avaliação de aluno, feedback, troca de aula, evento, cronômetro iniciado.
- Aluno: check-in, edição do perfil, registro no Diário de Tatame (aula, peso), inscrição em evento, pagamento informado.
- Cada uma grava um `tipo: "acao"` no mesmo ponto em que hoje já grava no Firestore, por um helper comum
  `registrar(db, academiaId, evento)` que nunca derruba a ação principal (erro do registro é engolido e só vai ao console).

### Tela Auditoria (painel, só dono)

- Entra no menu como "Auditoria", visível só para dono/superadmin (não aparece em perfis da equipe e não pode ser
  dada a ninguém pelo editor de perfis).
- Três abas no padrão `.chips.seg`:
  1. **Movimento** — linha do tempo, mais recente primeiro, em frases de gente, filtrável por pessoa, por tipo
     (Entradas · Edições · Exclusões · Portais) e por período (Hoje · 7 dias · 30 dias). Clique numa edição abre
     o antes → depois; numa exclusão, a cópia do item.
  2. **Equipe e professores** — um cartão por pessoa: último acesso ("há 3 dias"), entradas nos últimos 30 dias,
     o que fez; para professores, **pendências** calculadas com dados que já existem.
     *Decisão do construtor:* usar **exatamente as mesmas regras que o professor já vê na própria tela inicial**
     (`resumoDoInicio` → "Presença não lançada"; `paraAvaliarSemana`/avaliação kids mensal), com a mesma janela.
     Assim o dono nunca vê como pendência algo que o professor não viu como pendência. Aula sem foto entra só como
     informação ("3 de 5 aulas com foto nos últimos 30 dias"), não como pendência, porque foto não é obrigatória hoje.
     Ordenado de quem está mais parado para o mais ativo.
  3. **Alunos** — quem entrou no portal nos últimos 30 dias, quem usa o Diário, e quem não aparece.
     *Decisão do construtor:* como não há histórico antes da entrega, não existe "nunca entrou": quem tem conta
     ligada e nenhuma entrada aparece como "sem entrada desde dd/mm" (data da entrega); quem não tem conta ligada
     aparece como "ainda não criou a conta".
- Leitura paginada (consulta por `em` decrescente, 200 por vez, "Carregar mais"), para não pesar nas leituras grátis.

### Volume esperado (GB Sobradinho)

~5 pessoas da equipe + 3 professores + ~150 alunos: entradas ≈ 150/dia no pior caso, edições do painel ≈ 50–150/dia,
ações de portal ≈ 200/dia. Total bem abaixo de 1 mil gravações/dia.

## Também resolve / depende

- A regra de leitura da auditoria é nova e independe da lacuna antiga (equipe lê todo o painel). Essa lacuna
  continua e é assunto separado.
- O histórico anterior a esta entrega não existe; a tela mostra, para professores, o que já dá para tirar de
  `autor`/`criadoPor` de fotos, avaliações e eventos.

## Deixado para quem construir

- Nome exato dos arquivos novos (sugestão: `js/logica/auditoria.js` para montar eventos e frases, `js/nuvem/auditoria.js`
  para gravar/ler, `js/telas/auditoria.js` para a tela).
- Lista exata de campos internos ignorados na comparação.
- Formato da frase de cada tipo de ação, desde que leia como gente.

## Mudança (17/12/2026, depois da entrega)

O dono pediu que a auditoria fique **só com o dono do BJJ Core** (superadmin), e não com o dono/administrador
de cada academia. A regra passou a `read: superadmin()` e `delete: superadmin()` (180 dias); o item "Auditoria"
some do menu de quem não é o dono do BJJ Core; no Painel do dono, cada academia ganhou o botão "Auditoria",
que entra no suporte direto na tela.
Depois, a pedido do dono, a "Auditoria" saiu de vez do menu lateral da academia (nem o dono do BJJ Core a vê
ali): ela abre só pelo botão "Auditoria" de cada academia no Painel do dono.
