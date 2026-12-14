# Avaliação com estrelas pelo professor — desenho e plano (aprovado em 14/12/2026)

## Por quê
O aluno quer saber como está indo, na voz do professor. Modelo do GB App: estrelas (1 a 5) por posição.
Adulto: rápido e semanal ("como foi a semana"). Kids: mensal e maior, em dois blocos — comportamento no
tatame e o treino — e os pais acompanham.

## O que fica decidido
- **Posições** (padrão, editável em Configurações): adulto — Guarda fechada por cima, Guarda fechada por baixo,
  Passagem de guarda, Guarda aberta, Meia guarda por cima, Meia guarda por baixo, Queda ataque, Queda defesa,
  Montada ataque, Montada defesa, Costas ataque, Costas defesa, 50/50 ataque. Kids — Rolamento e queda,
  Guarda, Passagem de guarda, Montada, Costas, Fuga de posição, Defesa pessoal.
- **Adulto, semanal**: o professor vê quem treinou com ele na semana (presenças do espelho + pedidos dele).
  Dá estrelas só nas posições que trabalhou (vazio = não avaliado) e uma frase (até 300). Semana = segunda-feira.
- **Kids, mensal**: crianças das turmas dele; quem falta no mês primeiro. Bloco **Comportamento no tatame**
  (respeito, disciplina, atenção, coleguismo — os mesmos de hoje) + comentário; bloco **Treino** (posições
  kids) + comentário.
- **Na hora (forma 2)**: documento `academias/{a}/avaliacoesProfessor/{alunoId}_{periodo}_{professorId}`
  `{ alunoId, professorId, professorNome, tipo: "semana"|"mes", periodo, posicoes: {nome: 1..5},
  comportamento: {respeito..: 1..5}, comentario, comentarioComportamento, criadoEm }`. O nome da posição é a
  chave do mapa (mudar a lista não quebra o histórico).
- **Regras**: professor cria/atualiza só a dele e só de aluno do espelho dele (`portalProfessor/{eu}.alunos`),
  campos fixos, tamanhos limitados, `criadoEm == request.time`; lê/apaga só as dele. Aluno/família lê só a do
  próprio perfil (`meuPerfil`). Membro/superadmin leem e apagam. **firebase deploy** depois (o Leandro roda).
- **Aluno/família**: tela Evolução mostra "Avaliação do professor": a última (semana ou mês), a nota atual por
  posição com seta de subiu/caiu, e os comentários; kids mostra os dois blocos.
- **Painel**: as mensais dos kids entram em `d.avaliacoes` (mes, notas, obs, posicoes, obsTreino, origem
  professor) — a ficha e o lembrete do mês já usam isso. As semanais dos adultos não entram no painel
  (o documento do painel tem limite de tamanho); a ficha do adulto lê as últimas direto da nuvem.
- **Configurações**: duas listas (adulto, kids), uma posição por linha; vão para o espelho da equipe.

## Abordagens
- Na hora (escolhida): o aluno vê logo que o professor salva; precisa de regra nova.
- Só depois que o painel junta: sem regra de leitura para o aluno, mas atrasa dias — mata a semanal.

## Plano
1. `js/logica/avaliacao-professor.js` (TDD): listas padrão, `semanaDe(iso)`, `idAvaliacao`, `avaliacaoValida`,
   `paraAvaliarSemana(e, professorId, hoje)`, `paraAvaliarMes(e, hoje, feitas)`, `evolucaoPosicoes(lista)`,
   `juntarAvaliacoesKids(d, docs)`.
2. Regras + teste de texto; nuvem do professor (salvar/ouvir as dele), do aluno (ouvir do perfil), do painel
   (ouvir as mensais e juntar; ler as do aluno para a ficha); espelho da equipe leva as posições.
3. Professor: tela `#avaliar` (Semana | Mês) e atalho no Início.
4. Aluno: bloco na Evolução.
5. Painel: ficha (kids com Treino; adulto com as últimas semanas) e Configurações.
6. Suíte inteira + navegador.
