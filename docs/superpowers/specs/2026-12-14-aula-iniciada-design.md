# Aula iniciada no portal do professor — desenho curto (aprovado em 14/12/2026)

## Por quê
Na hora da aula o professor não precisa ver o conteúdo (ele já sabe o que vai dar). Precisa do relógio da aula,
do cronômetro das lutas à mão e dos alunos para a presença — por toque ou pela foto no fim. Quem fez check-in
pelo celular antes da aula já deve aparecer marcado.

## Desenho
- A aula de hoje, dele, mostra **Iniciar aula** desde 15 min antes até o fim. Só o toque abre a tela da aula
  iniciada (antes entrava sozinha no horário). A chamada iniciada continua guardada no aparelho.
- Tela da aula iniciada: cartão vermelho com **tempo de aula que já passou** em número grande, barra, início e
  término; **Começar as lutas** abre o cronômetro direto nos rounds e "Voltar à aula" volta para esta tela.
- Chamada: **Tirar a foto da turma** (mesma análise da foto), busca, lista com quem fez check-in primeiro e
  marcado, com a etiqueta "fez check-in"; "fique de olho" vira etiqueta no nome. **Finalizar aula** igual a hoje.
- Conteúdo e assunto extra saem da tela e ficam em **Opções**.

## Regra (aprovada)
`academias/{a}/checkinsAluno/{id}`: leitura também para `professorDa(a)` (só leitura). O professor consulta por
`turmaId` + `data` da aula. Exige `firebase deploy --only firestore:rules` (o Leandro roda).

## Abordagens
- Ler os check-ins direto (escolhida): a lista já nasce com eles, ao vivo.
- Esperar o painel juntar no espelho: sem mudar regra, mas só chega depois que o painel abre — não serve na hora da aula.

## Fica com quem constrói
Textos finais, espaçamentos, ordem fina da lista.
