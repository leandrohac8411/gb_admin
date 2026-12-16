// Aula livre (ex.: sábado): o professor posta a foto e marca quem estava, o aluno pode fazer check-in,
// tudo fica registrado, mas não conta como presença (graduação, frequência, metas, ranking, relatórios).
// A marcação é da turma (turmas[].livre); por isso vale também para as aulas que já passaram.
import { professorDandoAula } from "./professor-aluno.js";
export const ROTULO_AULA_LIVRE = "Aula livre · não conta como presença";

export const ehAulaLivre = turma => turma?.livre === true;

// As presenças que contam: fora as de turma livre e as da ficha do professor na aula que ele mesmo deu
// (dando aula não é treino). Sem nada disso, devolve a própria lista (nada muda).
export function presencasQueContam(d) {
  const checkins = d?.checkins || [];
  const livres = new Set((d?.turmas || []).filter(ehAulaLivre).map(t => t.id));
  const fichas = new Set((d?.professores || []).map(p => p.alunoId).filter(Boolean));
  if (!livres.size && !fichas.size) return checkins;
  return checkins.filter(c => !livres.has(c.turmaId) && !(fichas.has(c.alunoId) && professorDandoAula(d, c.alunoId, c.turmaId, c.data)));
}
