# Portal do professor (/professor) · entrega 1: escala, agenda, troca e presença pela foto

Data: 08/12/2026. Itens da lista: N7 e parte do P7 (docs/PRIORIDADES.md).

## Por que

Hoje o professor não tem uma entrada própria. Quem entra no painel com papel `equipe` vê tudo, inclusive o financeiro.
O dono quer que o professor:
- saiba quais aulas vai dar e o que ensinar;
- resolva sozinho, com outro professor, quando não puder dar uma aula;
- dê a presença pela foto da aula, como a recepção já faz.

**Como se mede o sucesso:**
- o professor abre o app para tirar a foto da aula, e a presença entra;
- as trocas chegam ao fechamento do mês (N4) sem ninguém ajustar à mão.

## Metas

1. **Escala.** O admin define quem dá cada aula:
   - o professor fixo da turma, que já existe (`turma.professorId`);
   - exceções por data.
2. **Agenda do professor.** As próximas aulas dele, com:
   - o conteúdo da semana do ciclo GB (`temaDaAula`);
   - um **assunto extra** que ele mesmo escreve.
3. **Troca, que vale na hora:**
   - o professor passa a aula para outro professor que pode dar aquele programa;
   - ou deixa a aula **em aberto**, e o primeiro professor habilitado que tocar em **Pegar** fica com ela.
   - O admin recebe o aviso no sino.
   - Uma aula em aberto na véspera aparece para o admin como **sem professor**.
4. **Quem pode dar o quê.** O professor tem `programas` (GB1, GB2, Kids, um ou mais).
   - A aula "GB1+GB2" exige os dois.
   - A escala e a troca só oferecem quem está habilitado.
5. **Presença pela foto no /professor.** É o mesmo fluxo da tela de presença do painel:
   - tira ou escolhe a foto;
   - o app reconhece os rostos e o professor confere;
   - ao confirmar, a presença entra e a foto fica na aula.
   - Se a foto da aula já existe, porque a recepção ou ele já postaram, o app mostra a foto e não pede outra.
   - **Compartilhar** abre o compartilhar do celular com a foto e uma legenda pronta, para postar no grupo da Gracie.
5b. **Convidado na foto** (no painel e no /professor).
   - Na lista de cada rosto, além dos alunos, entra **Convidado**. Ao escolher, digita o nome.
   - Enquanto digita, o app sugere os nomes de convidados que já vieram, para a grafia ficar igual.
   - Se a aula tem prospect com experimental marcada, ele aparece primeiro, e escolher marca a experimental como feita.
   - **Não vira aluno:** sem ficha e fora do limite do plano.
   - **Rosto não é guardado:** ele não aceitou o termo do rosto.
   - Cada aparição fica em `convidados` (balde do painel): `{ id, nome, turmaId, data, professorId?, prospectId? }`.
   - **Na 3ª aula com o mesmo nome** (comparado sem acento e sem maiúscula):
     - o sino avisa "Fulano treinou 3 vezes como convidado: hora de fechar a matrícula";
     - o nome entra em Prospects na etapa "experimental", com a observação das aulas, se ainda não estiver lá.
   - Uma aula em que só treinaram convidados conta como aula dada no fechamento (N4).
6. **Alunos da aula.** Na aula, a lista dos alunos com etiquetas:
   - primeira aula;
   - pronto para graduar;
   - sumido (mais de 14 dias sem treinar);
   - aniversário na semana.
7. **No painel:**
   - **Professores** ganha:
     - e-mail de acesso, que libera o /professor como o e-mail do aluno libera o /aluno;
     - os programas que ele pode dar.
   - Uma tela **Escala** mostra a semana:
     - cada aula com o professor;
     - as aulas em aberto destacadas;
     - as trocas recentes;
     - a opção de trocar o professor de uma data.

## Fora desta entrega

Ficam para a entrega 2 ou 3:
- desempenho por professor;
- avaliação da aula pelos alunos;
- aulas mais cheias;
- o extrato do professor;
- recados.

Também ficam de fora:
- **O assunto extra no portal do aluno:** fica para depois.

## O que não pode acontecer

- O professor ler qualquer dado financeiro ou os dados da academia (`painel/*`). Ele **não** vira `membro`.
- Presença em dobro quando a recepção e o professor postam a mesma aula. O id é `turma_data`, e a lista de presença junta sem repetir.
- Uma troca para alguém que não pode dar aquele programa, nem pelo app nem gravando direto no banco.
- Um professor regravar o rosto de aluno fora das turmas dele.
- Mudar o fluxo da foto que a recepção usa hoje no painel.

## Restrições

- Custo zero: plano gratuito do Firebase, sem Blaze e sem Cloud Functions.
- Tudo em `academias/{a}/...`.
- As duas versões de regras recebem as mudanças: `firestore.rules` e `firestore.rules.fase2`.
- Local primeiro: sem commit nem push até o dono testar. O deploy é ele quem faz.
- Cada arquivo mantém a quebra de linha que já tem (há arquivos CRLF).

## Abordagens consideradas

- **A. Portal separado com espelho, como o /aluno.** Escolhida pelo dono.
  - O painel copia para áreas próprias só o que o professor precisa.
  - O professor grava pedidos, e o painel junta.
  - O professor nunca lê `painel/*`.
- **B. Papel "professor" dentro do painel com o menu cortado.**
  - Descartada: o documento `painel/alunos` tem valores e planos, o banco não esconde parte de um documento, e o professor poderia gravar nos dados da academia.
- **C. Separar o armazenamento do painel por partes.**
  - Descartada agora: mexe no jeito que todo o painel grava, e o risco é alto.

## Desenho

### Acesso

- O professor ganha `email` e `programas: ["GB1","GB2","Kids"]` no cadastro (Gestão › Professores).
- Com o e-mail preenchido, o painel grava `acessosEquipe/{email}`: `{ professorId, nome, ativo, academiaId }`.
  - É uma coleção separada de `acessos`, que é a dos alunos.
  - Mesmo padrão do `espelhoAcesso` do aluno.
- **Regra nova:** `professorDa(a)`. Vale com e-mail verificado, `acessosEquipe/{email}.ativo == true`, a mesma academia e a academia ativa.
- **Login:** `/professor/index.html` com e-mail e senha, como o /aluno (`js/aluno/entrar.js` como modelo). O primeiro acesso é por "criar senha" com o e-mail liberado, como o aluno.

### Espelhos (o painel grava ao abrir e ao salvar, como o `portal-sincronia`)

- **`portalEquipe/atual`**, lido por qualquer professor da academia. Contém:
  - `professores`: `{id: {nome, programas}}`;
  - `turmas`: `{id: {diaSemana, horario, programa, categoria, professorId}}`, adulto e kids;
  - `escala`: as exceções futuras e das últimas 2 semanas, `{ "turma_data": professorId | null }`, vindas de `aulasDadas`;
  - o que `temaDaAula` precisa: cronograma e âncoras, como no `portalGrade`;
  - nome e logo da academia.
- **`portalProfessor/{professorId}`**, só o próprio professor lê. Contém:
  - `alunos` das turmas dele: `{id: {nome, faixa, graus, categoria, etiquetas: [...], semFoto: bool}}`. Sem valor, plano, contato nem documentos;
  - `presencas`: os check-ins das últimas 4 semanas nas turmas dele, `{ "turma_data": [alunoIds] }`.
- **Para a foto:**
  - o professor lê `rostos/{pessoaId}` (regra nova: `professorDa(a)` pode ler);
  - ao confirmar, o app **aprende o rosto** como o painel (`aprenderDescritor`). Regra: `professorDa(a)` só faz update em `rostos/{alunoId}` de aluno que está em `portalProfessor/{meuProfessorId}.alunos`, com `rostoOk`. Não cria nem apaga rosto, nem mexe no rosto de professor;
  - e lê/grava `fotos/{turma_data}` só de turmas que existem.
  - A assinatura de rosto vai para o celular dele, como já vai para o celular da recepção. O dono decidiu assim.

### Pedidos (o professor grava; o painel junta e apaga)

- **`trocasAula/{turma_data}`**: `{ turmaId, data, de, para (professorId ou null = em aberto), em }`.
  - **O documento não é apagado.** É a verdade da troca até a data passar.
  - O painel copia para `aulasDadas` (`professorId`), e o fechamento (N4) passa a contar para quem pegou.
  - O painel apaga as trocas com mais de 60 dias.
  - **Regras:**
    - só grava quem hoje é o dono da aula, ou seja, o `para` do documento existente ou, se não houver documento, o professor da turma/escala em `portalEquipe/atual`;
    - ou, com `para == null`, um professor habilitado pegando para si;
    - `para` precisa ter o programa da turma.
- **`presencasProfessor/{turma_data}`**: `{ turmaId, data, professorId, alunoIds: [..], convidados: [{ nome, prospectId? }], criadoEm }`.
  - Para sugerir os nomes, o espelho `portalEquipe/atual` leva a lista de nomes de convidados dos últimos 90 dias, só o nome.
  - O painel junta em `checkins` com origem "foto" e apaga.
  - Se a recepção já deu a presença, junta sem repetir.
- **`assuntosAula/{turma_data}`**: `{ turmaId, data, professorId, texto (até 200 caracteres) }`.
  - Lido por qualquer professor e pelo painel.
  - Grava só quem está dando aquela aula.

### Telas do /professor (mesmo visual do /aluno)

- **Início:**
  - a próxima aula em destaque, com horário, turma, semana GB, conteúdo, assunto extra e o botão **Foto da aula**;
  - as aulas em aberto que ele pode pegar.
- **Agenda:** as próximas 4 semanas. Cada aula tem:
  - **Passar aula**: escolher um professor habilitado, ou "deixar em aberto";
  - **Assunto extra**.
- **Aula:**
  - conteúdo e assunto;
  - alunos com etiquetas;
  - foto e presença:
    - sem foto: **Foto da aula**, com o mesmo fluxo de análise do painel;
    - com foto: mostra a foto e os presentes, com o botão **Compartilhar**.
- **Perfil:** nome, programas e sair.

### Painel

- **Gestão › Professores:** campos **E-mail de acesso** e **Programas** (chips).
- **Tela nova Escala**, no menu Gestão:
  - a semana, com seletor;
  - cada aula com o professor;
  - as aulas em aberto em vermelho, com a troca e o autor;
  - um select para o admin escalar outro professor naquela data. Grava em `aulasDadas`, só com quem está habilitado.
- **Sino:**
  - "Rafael passou a aula de ter 19h para Camila";
  - "Aula de sáb 10h30 sem professor".
- **Financeiro › Professores (N4):** passa a ler as trocas, sem mudança visual.

### Reaproveitar

- A análise da foto de `js/telas/checkins.js` (`abrirAnalise`): separar a parte de reconhecer e conferir em um módulo que recebe os dados (alunos, rostos, presenças), para o painel e o /professor usarem o mesmo código.
- `js/logica/portal-sincronia.js` como modelo para os novos espelhos e pedidos.

## Decisões minhas (o dono pode corrigir)

- **"Sumido":** mais de 14 dias sem treinar.
- **Agenda:** mostra 4 semanas à frente.
- **Trocas:** apagadas depois de 60 dias.
- **Nomes de coleção:** `acessosEquipe`, `portalEquipe`, `portalProfessor`, `trocasAula`, `presencasProfessor`, `assuntosAula`.
- **Passar para alguém específico vale na hora, sem aceite do outro.** Os dois combinaram por fora, como o dono descreveu. O outro professor vê a aula na agenda dele.
- **Professor que também treina:** o "Treinou" dele fica só no painel nesta entrega.

## O que fica para quem constrói

- A divisão exata de `abrirAnalise` em módulo compartilhado.
- O visual fino das telas, seguindo o /aluno.
- Os testes: lógica pura (habilitação, quem é o dono da aula, juntar presenças sem repetir, etiquetas, espelhos) e as regras com `includes`, como nos testes atuais.
