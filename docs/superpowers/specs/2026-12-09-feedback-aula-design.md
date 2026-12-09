# Feedback da aula para o professor (desenho curto)

## Por quê
O professor quer saber se a turma entendeu a aula ou se precisa voltar no assunto. O aluno já avalia cada
técnica no diário (saiu bem / às vezes / não saiu) e a dificuldade da aula (tranquila / puxada / muito pesada),
mas isso hoje é só dele.

## Decidido com o Leandro
- O professor vê **só os totais**, sem nomes. Os totais só aparecem com **3 respostas ou mais**.
- Caminho **A (pelo painel)**: o aluno manda uma cópia da avaliação; o painel soma e põe os totais no espelho
  do professor; o professor nunca lê respostas uma a uma.

## Abordagens consideradas
- **A. Pelo painel** (escolhida): mesmo caminho de trocas/presenças/eventos. Regras simples; atualiza quando o painel abre.
- **B. Placar direto em tempo real**: regras complexas para garantir um voto por aluno e trocar voto; fácil de burlar; ganho pequeno.

## Como funciona (chamadas minhas, para conferir)
1. **Aluno** (portal): ao salvar o diário de uma aula da grade, grava também
   `academias/{a}/avaliacoesAula/{turmaId}_{data}_{alunoId}` = `{ alunoId, turmaId, data, tecnicas: {nome: "bem"|"asvezes"|"nao"}, dificuldade: 1..5|null, criadoEm }`.
   Só as técnicas com resultado (no máximo 20). Apagar as anotações grava a avaliação vazia (o painel tira a contribuição).
   Aviso no diário: "Sua avaliação vai sem nome para o professor (aparece quando 3 ou mais alunos avaliam)."
2. **Regras**: o aluno cria/atualiza só a dele (id e alunoId = o dele, chaves fixas, valores válidos, `criadoEm == request.time`);
   lê só a dele; a equipe lê e apaga.
3. **Painel**: junta os pedidos (como `juntarEquipe`) em `d.avaliacoesAula[turma_data][alunoId] = {tecnicas, dificuldade}`
   (substitui a resposta anterior do mesmo aluno; vazia remove) e apaga os pedidos. Guarda só os últimos 90 dias.
   Essas respostas individuais nunca aparecem na tela do painel.
4. **Espelho do professor** (`portalProfessor/{id}`): `feedback[turma_data] = { respostas, tecnicas: [{nome, bem, asvezes, nao}], dificuldade: {1,3,5} }`,
   só das aulas que **ele deu** (dono pela escala, com trocas) e com **3+ respostas**.
5. **Professor** (portal): no dia escolhido do calendário de "Aulas anteriores", cada aula mostra "8 avaliaram";
   na tela da aula (`#aula/turma/data`), o bloco "Como a turma saiu" com barras por técnica (verde/amarelo/vermelho),
   a dificuldade mais votada e o selo **revisar** quando "às vezes + não saiu" passa de metade. Com 1–2 respostas: "Ainda poucas avaliações".

## Fora do escopo
- Comentário em texto do aluno para o professor (risco de identificar e de moderar).
- Notificação ao professor; ranking de professores; o dono ver o feedback de todos (pode vir depois).

## Testes
Lógica pura: juntar (substitui, vazia remove, 90 dias), espelho (só aulas dele, mínimo 3, soma certa por técnica),
selo revisar. Regras: chaves, valores, id do próprio aluno.

## Ajustes depois da revisão (09/12)
- Técnica com menos de 3 respostas não vai ao professor (técnica digitada à mão por um aluno só apontaria quem marcou).
- Pedido com data depois de "hoje" do painel não é apagado: painel aberto desde ontem guarda para a próxima junção.
- Fica como está (para conferir): quem entra no painel (equipe) consegue, tecnicamente, ler as respostas individuais
  pelo banco; nenhuma tela mostra. Não é exigida presença registrada para avaliar.

## Mudança do Leandro (09/12): feedback já com 1 resposta
- "Pode colocar mesmo que seja só um aluno… bom que terá sempre um feedback." Mínimo agora é 1 (MIN_RESPOSTAS = 1),
  e toda técnica marcada aparece. O aviso ao aluno passou a ser: "Sua avaliação vai para o professor da aula, sem o seu
  nome. Em turma pequena, ele pode deduzir quem marcou." (o que valia acima sobre "3 respostas" fica substituído).

## Escala de 1 a 5, "o que foi difícil" e comentário (09/12, aprovado pelo Leandro)
Pedido: "ter só esses 3 emojis... muito simples. Tem que ter de 1 a 5... de 3 para baixo precisa entender o que foi
difícil para o professor ter o feedback e dar mais atenção." Comentário: "sim, pode fazer um comentário".

- **Nota da aula** `nota` 1–5, **5 = tranquila / entendi tudo, 1 = muito difícil** (rótulos: 1 Muito difícil, 2 Difícil,
  3 Médio, 4 Tranquila, 5 Muito tranquila). Substitui os 3 rostos.
- Com nota **≤ 3** abre **"O que foi difícil?"** (vários): cada técnica da aula + "Ritmo rápido", "Explicação",
  "Condicionamento", "Parceiro de treino" → `dificil: string[]` (até 12, cada uma até 80).
- **Comentário para o professor** (opcional, qualquer nota) → `comentario` até 280 caracteres. Aviso: vai sem nome.
- Aulas antigas: `dificuldade` (1 tranquila…5 muito pesada) vira nota por `6 - dificuldade` (tranquila→5, puxada→3,
  muito pesada→1). Filtro "Difíceis" do diário e "Meu jogo" passam a usar a nota (≤ 2).
- Pedido do aluno: `{ alunoId, turmaId, data, tecnicas, nota, dificil, comentario, criadoEm }` (sai `dificuldade`).
- Professor (espelho, sem nome): `{ respostas, tecnicas, notas: {1..5}, media, dificil: [{ nome, n }], comentarios: [texto] }`
  (comentários em ordem alfabética, para a ordem não indicar quem escreveu). Tela: "Nota média 3,4", barra das notas,
  "O que foi difícil" com contagem e os comentários.
