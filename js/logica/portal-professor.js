// Portal do professor (/professor): monta o que as telas mostram a partir dos espelhos do painel
// (portalEquipe/atual e portalProfessor/{id}) + as trocas de aula (valem na hora) + o que ele mesmo mandou.
import { diaSemana, somarDias } from "./datas.js";
import { habilitado } from "./escala.js";

export const DIAS_AGENDA = 28, DIAS_HISTORICO = 90;

export function montarEstadoProfessor({ equipe, espelho, trocas = [], assuntos = [], pedidos = [] }, professorId, hojeISO, agoraHHMM = "00:00") {
  const turmas = equipe?.turmas || {}, escala = equipe?.escala || {}, eu = equipe?.professores?.[professorId] || { nome: "", programas: [] };
  const porTroca = new Map(trocas.map(x => [x.id, x.para ?? null]));
  const dono = (turmaId, data) => {
    const id = `${turmaId}_${data}`;
    if (porTroca.has(id)) return porTroca.get(id);
    if (Object.prototype.hasOwnProperty.call(escala, id)) return escala[id];
    return turmas[turmaId]?.professorId || null;
  };
  const aulas = [];
  for (let i = 0; i <= DIAS_AGENDA; i++) {
    const data = somarDias(hojeISO, i);
    for (const [turmaId, t] of Object.entries(turmas)) {
      if (Number(t.diaSemana) !== diaSemana(data)) continue;
      aulas.push({ id: `${turmaId}_${data}`, turmaId, data, horario: t.horario, programa: t.programa, categoria: t.categoria || "adulto",
        turma: { id: turmaId, ...t }, professorId: dono(turmaId, data), professorDaTurma: t.professorId || null });
    }
  }
  aulas.sort((x, y) => x.data.localeCompare(y.data) || String(x.horario).localeCompare(String(y.horario)));
  const minhasAulas = aulas.filter(a => a.professorId === professorId);
  // Aulas anteriores (últimos 90 dias, como as presenças do espelho), da mais recente para a mais antiga.
  const aulasPassadas = [];
  for (let i = 1; i <= DIAS_HISTORICO; i++) {
    const data = somarDias(hojeISO, -i);
    for (const [turmaId, t] of Object.entries(turmas)) {
      if (Number(t.diaSemana) !== diaSemana(data) || dono(turmaId, data) !== professorId) continue;
      aulasPassadas.push({ id: `${turmaId}_${data}`, turmaId, data, horario: t.horario, programa: t.programa, categoria: t.categoria || "adulto",
        turma: { id: turmaId, ...t }, professorId, professorDaTurma: t.professorId || null });
    }
  }
  aulasPassadas.sort((x, y) => y.data.localeCompare(x.data) || String(y.horario).localeCompare(String(x.horario)));
  const abertas = aulas.filter(a => !a.professorId && habilitado(eu, a.turma));
  const deHoje = minhasAulas.filter(a => a.data === hojeISO);
  const aulaDeHoje = deHoje.find(a => a.horario >= agoraHHMM) || deHoje[deHoje.length - 1] || null;
  const mapaAssuntos = new Map(assuntos.map(x => [x.id, x]));
  const presencas = espelho?.presencas || {};
  return {
    eu: { id: professorId, ...eu }, academia: equipe?.academia || null, alunos: espelho?.alunos || {}, minhasAulas, aulasPassadas, abertas, aulaDeHoje,
    dono, assunto: id => mapaAssuntos.get(id)?.texto || "",
    // O professor pode trocar o conteúdo da grade GB só naquela aula (tema + técnicas); null = segue a grade.
    planoDoDia: id => {
      const x = mapaAssuntos.get(id);
      const tecnicas = (Array.isArray(x?.tecnicas) ? x.tecnicas : []).filter(t => typeof t === "string" && t.trim());
      return x && (x.tema || tecnicas.length) ? { tema: x.tema || "", tecnicas } : null;
    },
    nomeProfessor: id => equipe?.professores?.[id]?.nome || "",
    habilitadosPara: turma => Object.entries(equipe?.professores || {}).filter(([id, p]) => id !== professorId && habilitado(p, turma))
      .map(([id, p]) => ({ id, nome: p.nome })).sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR")),
    presentes: (turmaId, data) => {
      const id = `${turmaId}_${data}`, s = new Set(presencas[id] || []);
      for (const p of pedidos) if (p.id === id) for (const a of p.alunoIds || []) s.add(a);
      return [...s];
    }
  };
}
