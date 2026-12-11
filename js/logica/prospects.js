// Funil de prospects: o que acontece quando um cartão é solto em outra coluna.
const ETAPAS_VALIDAS = ["novo", "contato", "experimental", "matriculado", "perdido"];

// "agendar": abre a escolha de dia e turma da aula experimental.
// "matricular": abre o cadastro do aluno (vira matriculado ao salvar).
// "mover": só troca a etapa. null: não faz nada (mesma coluna; matriculado não volta).
export function acaoAoSoltar(de, para) {
  if (de === para || de === "matriculado" || !ETAPAS_VALIDAS.includes(para)) return null;
  if (para === "experimental") return "agendar";
  if (para === "matriculado") return "matricular";
  return "mover";
}
