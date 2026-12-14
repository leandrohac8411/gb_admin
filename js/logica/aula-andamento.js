// Aula em andamento no /professor: a chamada por toque (sem tela), o resumo e o envio da presença.
// O envio é o mesmo pedido que a foto da aula manda (presencasProfessor, um por aula); o painel junta.

import { diasEntre } from "./datas.js";

const semAcento = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

// Alunos da categoria da aula; quem fez check-in pelo celular primeiro, depois quem mais veio nesta turma
// (presenças do espelho), depois por nome.
export function listaDaChamada(e, aula, checkins = []) {
  const fez = new Set(checkins);
  const vezes = new Map();
  for (const [id, ids] of Object.entries(e.espelho?.presencas || {})) {
    if (id.slice(0, id.lastIndexOf("_")) !== aula.turmaId) continue;
    for (const a of new Set(ids || [])) vezes.set(a, (vezes.get(a) || 0) + 1);
  }
  const cat = aula.categoria || "adulto";
  return Object.entries(e.alunos || {}).filter(([, a]) => (a.categoria || "adulto") === cat)
    .map(([id, a]) => ({ id, nome: a.nome || "", faixa: a.faixa || "branca", graus: Number(a.graus) || 0, categoria: a.categoria || "adulto",
      etiquetas: a.etiquetas || [], vezes: vezes.get(id) || 0, checkin: fez.has(id) }))
    .sort((x, y) => y.checkin - x.checkin || y.vezes - x.vezes || x.nome.localeCompare(y.nome, "pt-BR"));
}

// Já marcados: quem tem presença nesta aula (foto ou envio anterior) e quem fez check-in pelo celular.
export const marcadosIniciais = (e, aula, checkins = []) => new Set([...e.presentes(aula.turmaId, aula.data), ...checkins]);

export function filtrarPorNome(lista, termo) {
  const t = semAcento(termo);
  return t ? lista.filter(a => semAcento(a.nome).includes(t)) : lista;
}

export function resumoDaChamada(lista, marcados) {
  const presentes = lista.filter(a => marcados.has(a.id));
  const com = et => presentes.filter(a => a.etiquetas.includes(et)).map(a => a.nome);
  return { presentes: presentes.length, total: lista.length, graduar: com("graduar"), aniversario: com("aniversario") };
}

// O pedido inteiro da aula: os marcados (só alunos que o professor enxerga) e os convidados que a foto já mandou.
export function envioDaChamada(e, aula, marcados) {
  const antes = (e.pedidos || []).find(p => p.id === `${aula.turmaId}_${aula.data}`);
  const alunoIds = [...marcados].filter(id => Object.prototype.hasOwnProperty.call(e.alunos || {}, id)).slice(0, 80);
  return { turmaId: aula.turmaId, data: aula.data, professorId: e.eu.id, alunoIds, convidados: (antes?.convidados || []).slice(0, 20) };
}

// Momento da aula: "futura" (organizar: conteúdo, assunto extra, professor), "andamento" (15 min antes até o fim)
// e "passou". Foto, presença e fique de olho só a partir do andamento.
export function momentoDaAula(aula, hojeISO, agoraHHMM) {
  if (aula.data > hojeISO) return "futura";
  if (aula.data < hojeISO) return "passou";
  const min = hm => { const [h, m] = String(hm).split(":").map(Number); return h * 60 + (m || 0); };
  const ini = min(aula.horario), agora = min(agoraHHMM), dur = Number(aula.turma?.duracaoMin) || 60;
  return agora < ini - 15 ? "futura" : agora < ini + dur ? "andamento" : "passou";
}

// Fique de olho: só quem é de costume no horário (mais de 5 presenças nesta turma, no histórico do espelho)
// e está para graduar, faz aniversário na semana ou não vem há mais de 14 dias (em nenhuma turma).
export const VEZES_DE_COSTUME = 5, DIAS_SEM_VIR = 14;
export function fiqueDeOlho(e, aula, hojeISO) {
  const naTurma = new Map(), ultima = new Map();
  for (const [id, ids] of Object.entries(e.espelho?.presencas || {})) {
    const i = id.lastIndexOf("_"), turma = id.slice(0, i), data = id.slice(i + 1);
    for (const a of new Set(ids || [])) {
      if (turma === aula.turmaId) naTurma.set(a, (naTurma.get(a) || 0) + 1);
      if (data <= hojeISO && data > (ultima.get(a) || "")) ultima.set(a, data);
    }
  }
  const cat = aula.categoria || "adulto", r = [];
  for (const [id, a] of Object.entries(e.alunos || {})) {
    if ((a.categoria || "adulto") !== cat || (naTurma.get(id) || 0) <= VEZES_DE_COSTUME) continue;
    const et = a.etiquetas || [], sem = ultima.has(id) ? diasEntre(ultima.get(id), hojeISO) : 0;
    const motivo = et.includes("graduar") ? "Perto de graduar" : et.includes("aniversario") ? "Aniversário na semana" : sem > DIAS_SEM_VIR ? `Não vem há ${sem} dias` : "";
    if (motivo) r.push({ id, nome: a.nome || "", faixa: a.faixa || "branca", categoria: cat, motivo });
  }
  const ordem = m => (m.startsWith("Perto") ? 0 : m.startsWith("Anivers") ? 1 : 2);
  return r.sort((x, y) => ordem(x.motivo) - ordem(y.motivo) || x.nome.localeCompare(y.nome, "pt-BR"));
}
