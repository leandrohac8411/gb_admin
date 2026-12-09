// Escala dos professores: quem dá cada aula (professor fixo da turma + exceções por data em aulasDadas)
// e quem pode dar cada programa. Exceção da aula (id "turma_data"): { professorId } = substituto,
// { aberta: true } = passada para ninguém (em aberto), { contar: true } = aula sem aluno que conta (fechamento).
import { diaSemana, somarDias } from "./datas.js";

const PROGRAMAS = { GB1: ["GB1"], GB2: ["GB2"], "GB1+GB2": ["GB1", "GB2"], Kids: ["Kids"] };
export const programasDaTurma = turma => [...(PROGRAMAS[turma?.programa] || [])];

export function habilitado(professor, turma) {
  const precisa = programasDaTurma(turma), tem = Array.isArray(professor?.programas) ? professor.programas : [];
  return precisa.length > 0 && precisa.every(p => tem.includes(p));
}

export const professoresHabilitados = (professores, turma) =>
  (professores || []).filter(p => habilitado(p, turma)).sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"));

export const idDaAula = (turmaId, data) => `${turmaId}_${data}`;
const partes = id => [id.slice(0, id.lastIndexOf("_")), id.slice(id.lastIndexOf("_") + 1)];

export function donoDaAula({ turmas, aulasDadas }, turmaId, data) {
  const t = (turmas || []).find(x => x.id === turmaId);
  if (!t) return null;
  const ex = (aulasDadas || []).find(x => x.id === idDaAula(turmaId, data));
  if (ex?.aberta) return null;
  return ex?.professorId || t.professorId || null;
}

export function aulasDoPeriodo(d, deISO, ateISO) {
  const ex = new Map((d.aulasDadas || []).map(x => [x.id, x])), aulas = [];
  for (let dia = deISO; dia <= ateISO; dia = somarDias(dia, 1)) {
    for (const t of d.turmas || []) {
      if (Number(t.diaSemana) !== diaSemana(dia)) continue;
      const id = idDaAula(t.id, dia), e = ex.get(id);
      aulas.push({ id, turmaId: t.id, data: dia, horario: t.horario, programa: t.programa, categoria: t.categoria || "adulto",
        professorId: e?.aberta ? null : e?.professorId || t.professorId || null, professorDaTurma: t.professorId || null, aberta: !!e?.aberta });
    }
  }
  return aulas.sort((x, y) => x.data.localeCompare(y.data) || String(x.horario).localeCompare(String(y.horario)));
}

// Exceção da aula: some quando tudo volta ao normal (professor da turma, sem "aberta" nem "contar").
export function ajustarExcecao(d, id, mudar) {
  d.aulasDadas ||= [];
  const [turmaId, data] = partes(id), turma = (d.turmas || []).find(t => t.id === turmaId);
  let ex = d.aulasDadas.find(x => x.id === id);
  if (!ex) { ex = { id, turmaId, data }; d.aulasDadas.push(ex); }
  mudar(ex);
  if (!ex.professorId || ex.professorId === turma?.professorId) delete ex.professorId;
  if (!ex.aberta) delete ex.aberta;
  if (!ex.contar) delete ex.contar;
  if (!ex.professorId && !ex.aberta && !ex.contar) d.aulasDadas = d.aulasDadas.filter(x => x !== ex);
  return ex;
}

// professorId null = em aberto.
export const definirProfessorDaAula = (d, id, professorId) =>
  ajustarExcecao(d, id, ex => { if (professorId) { ex.professorId = professorId; ex.aberta = false; } else { delete ex.professorId; ex.aberta = true; } });

// Sino do painel: aulas sem professor de hoje até amanhã e trocas feitas nas últimas 48h (aulas que ainda vão acontecer).
export function pendenciasEquipe(d, hojeISO, agoraMs = Date.now()) {
  const semProfessor = aulasDoPeriodo(d, hojeISO, somarDias(hojeISO, 1)).filter(a => !a.professorId).length;
  const trocasRecentes = (d.aulasDadas || []).filter(x => x.trocadoEm && agoraMs - x.trocadoEm <= 48 * 3600e3 && x.data >= hojeISO).length;
  return { semProfessor, trocasRecentes };
}

// Excluir professor: as turmas dele e as aulas em que ele substituiria passam para "para".
// Sem turmas, "para" pode faltar: as substituições dele voltam para o professor da turma.
export function excluirProfessor(d, id, para = null) {
  const turmas = (d.turmas || []).filter(t => t.professorId === id);
  if (turmas.length && !para) throw new Error("O professor tem turmas: diga para quem elas passam.");
  for (const t of turmas) t.professorId = para;
  for (const ex of [...(d.aulasDadas || [])]) if (ex.professorId === id) ajustarExcecao(d, ex.id, x => { if (para) x.professorId = para; else delete x.professorId; });
  // Exceção que ficou igual ao professor da turma (o novo) deixa de ser exceção.
  for (const ex of [...(d.aulasDadas || [])]) if (turmas.some(t => t.id === ex.turmaId)) ajustarExcecao(d, ex.id, () => {});
  d.professores = (d.professores || []).filter(p => p.id !== id);
  return d;
}
