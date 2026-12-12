// Aula livre (ex.: sábado): o professor posta a foto e marca quem estava, o aluno pode fazer check-in,
// tudo fica registrado, mas não conta como presença (graduação, frequência, metas, ranking, relatórios).
// A marcação é da turma (turmas[].livre); por isso vale também para as aulas que já passaram.
export const ROTULO_AULA_LIVRE = "Aula livre · não conta como presença";

export const ehAulaLivre = turma => turma?.livre === true;

// As presenças que contam. Sem nenhuma turma livre, devolve a própria lista (nada muda).
export function presencasQueContam(d) {
  const checkins = d?.checkins || [];
  const livres = new Set((d?.turmas || []).filter(ehAulaLivre).map(t => t.id));
  return livres.size ? checkins.filter(c => !livres.has(c.turmaId)) : checkins;
}
