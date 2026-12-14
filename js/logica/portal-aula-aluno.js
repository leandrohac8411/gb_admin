// Portal do aluno: quem vai dar cada aula e o assunto extra que o professor escreveu.
// Quem dá: a troca feita no /professor (vale na hora) > a escala do painel (portalGrade) > o professor da turma.
// O aluno vê só o nome; aula em aberto fica sem nome ("Professor a definir" na tela).
const tem = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

export function aulasDoAluno({ grade, trocas = [], assuntos = [] }) {
  const turmas = { ...(grade?.turmas || {}), ...(grade?.turmasKids || {}) };
  const nomes = grade?.professores || {}, escala = grade?.escala || {};
  const porTroca = new Map((trocas || []).map(x => [x.id, x.para ?? null]));
  const porAssunto = new Map((assuntos || []).map(x => [x.id, String(x.texto || "").trim()]));
  const daTurma = turmaId => turmas[turmaId]?.professor || "";
  // Id de professor -> nome; sem o nome no espelho (grade antiga), fica o professor da turma.
  const nomeDe = (id, turmaId) => (id == null ? "" : nomes[id] || daTurma(turmaId));
  return {
    professor(turmaId, data) {
      if (!turmas[turmaId]) return "";
      const id = `${turmaId}_${data}`;
      if (porTroca.has(id)) return nomeDe(porTroca.get(id), turmaId);
      if (tem(escala, id)) return nomeDe(escala[id], turmaId);
      return daTurma(turmaId);
    },
    assunto: (turmaId, data) => porAssunto.get(`${turmaId}_${data}`) || ""
  };
}
