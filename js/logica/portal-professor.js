// Portal do professor (/professor): monta o que as telas mostram a partir dos espelhos do painel
// (portalEquipe/atual e portalProfessor/{id}) + as trocas de aula (valem na hora) + o que ele mesmo mandou.
import { diaSemana, somarDias, segundaDaSemana } from "./datas.js";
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

// Início do professor: aulas de hoje (com a que já passou marcada), a próxima, a semana (segunda a domingo)
// em números, aulas dos últimos 7 dias sem nenhuma presença (até 3) e avaliações novas da turma (até 2).
export function resumoDoInicio(e, hojeISO, agoraHHMM = "00:00") {
  // Passou = já terminou (início + duração): durante a aula ela continua sendo a próxima (o cartão vermelho).
  const min = hm => { const [h, m] = String(hm).split(":").map(Number); return h * 60 + (m || 0); };
  const hoje = e.minhasAulas.filter(a => a.data === hojeISO)
    .map(aula => ({ aula, passou: min(aula.horario) + (Number(aula.turma?.duracaoMin) || 60) <= min(agoraHHMM) }));
  const proxima = hoje.find(x => !x.passou)?.aula || e.minhasAulas.find(a => a.data > hojeISO) || hoje[hoje.length - 1]?.aula || null;
  const seg = segundaDaSemana(hojeISO), dom = somarDias(seg, 6);
  const passadasSemana = e.aulasPassadas.filter(a => a.data >= seg).length;
  const futurasSemana = e.minhasAulas.filter(a => a.data > hojeISO && a.data <= dom).length;
  const dadasHoje = hoje.filter(x => x.passou).length;
  const semana = { total: passadasSemana + hoje.length + futurasSemana, dadas: passadasSemana + dadasHoje, aDar: hoje.length - dadasHoje + futurasSemana };
  const desde = somarDias(hojeISO, -7);
  const recentes = [...hoje.filter(x => x.passou).map(x => x.aula).reverse(), ...e.aulasPassadas.filter(a => a.data >= desde)];
  const pendencias = recentes.filter(a => !e.presentes(a.turmaId, a.data).length).slice(0, 3).map(aula => ({ tipo: "presenca", aula }));
  const fb = e.espelho?.feedback || {};
  const avaliacoes = e.aulasPassadas.filter(a => a.data >= desde && fb[a.id]).slice(0, 2).map(aula => ({ aula, respostas: fb[aula.id].respostas, media: fb[aula.id].media }));
  return { hoje, proxima, semana, pendencias, avaliacoes };
}

// "Iniciar aula" no lugar de "Abrir aula": de 15 min antes do horário até o fim (duração da turma; 60 min se não tiver).
export function naHoraDaAula(aula, hojeISO, agoraHHMM, antesMin = 15) {
  if (aula.data !== hojeISO) return false;
  const min = hm => { const [h, m] = String(hm).split(":").map(Number); return h * 60 + (m || 0); };
  const ini = min(aula.horario), agora = min(agoraHHMM), dur = Number(aula.turma?.duracaoMin) || 60;
  return agora >= ini - antesMin && agora < ini + dur;
}

// Agenda: a faixa da semana (segunda a domingo) com quantas aulas minhas há em cada dia, e se dá para
// ir para a semana anterior (até 90 dias atrás) ou a seguinte (até 28 dias à frente).
export function faixaDaSemana(e, hojeISO, segunda) {
  const conta = new Map();
  for (const a of [...e.aulasPassadas, ...e.minhasAulas]) conta.set(a.data, (conta.get(a.data) || 0) + 1);
  const dias = Array.from({ length: 7 }, (_, i) => { const data = somarDias(segunda, i); return { data, aulas: conta.get(data) || 0, hoje: data === hojeISO }; });
  return { dias, antes: somarDias(segunda, -1) >= somarDias(hojeISO, -DIAS_HISTORICO), depois: somarDias(segunda, 7) <= somarDias(hojeISO, DIAS_AGENDA) };
}

export function aulasDoDia(e, data) {
  const porHora = (x, y) => String(x.horario).localeCompare(String(y.horario));
  return { minhas: [...e.aulasPassadas, ...e.minhasAulas].filter(a => a.data === data).sort(porHora), abertas: e.abertas.filter(a => a.data === data).sort(porHora) };
}

// Agenda no modo mês ("2026-12"): os dias com quantas aulas minhas, quantos vazios antes da primeira
// segunda, quais dias estão no alcance (90 dias atrás a 28 à frente) e se dá para ir ao mês anterior/seguinte.
export function mesDaAgenda(e, hojeISO, mes) {
  const conta = new Map();
  for (const a of [...e.aulasPassadas, ...e.minhasAulas]) conta.set(a.data, (conta.get(a.data) || 0) + 1);
  const de = somarDias(hojeISO, -DIAS_HISTORICO), ate = somarDias(hojeISO, DIAS_AGENDA), ini = `${mes}-01`, dias = [];
  for (let d = ini; d.startsWith(mes); d = somarDias(d, 1)) dias.push({ data: d, aulas: conta.get(d) || 0, hoje: d === hojeISO, dentro: d >= de && d <= ate });
  return { dias, vazios: (diaSemana(ini) + 6) % 7, antes: ini > de, depois: dias[dias.length - 1].data < ate };
}
