// De onde a presença pela foto tira os dados e para onde manda o resultado ("fonte").
// O painel usa a store; o /professor monta a sua com os espelhos (js/professor/telas/aula.js).
// fonte = { alunos, professores, checkins, turmas, rostos: Map, prospectsDaAula, nomesConvidados, professorId,
//           registrar({ lancar, convidados }) -> boolean, salvarFoto(registro) -> Promise, aprender(lista) -> Promise | null }
import { aprenderDescritor } from "./reconhecimento.js";
import { professorDandoAula } from "./professor-aluno.js";
import { registrarConvidados, prospectsDeConvidados, nomesRecentes, chaveNome } from "./convidados.js";

import { experimentaisAptos, aptoNaAula } from "./experimental.js";

// Rosto confirmado na foto (aluno presente ou professor) que não tinha sido reconhecido de cara vira mais
// uma referência da pessoa. Só de quem já autorizou o uso do rosto; consentimento e miniatura ficam os mesmos.
export function aprendizadosDaFoto({ rostos, professores }, escolhas, analise) {
  if (!escolhas?.length || !analise || !(rostos instanceof Map)) return [];
  const profs = new Set((professores || []).map(p => p.id));
  return escolhas.map((e, i) => ({ e, novo: analise.rostos[i]?.descritor }))
    .filter(({ e, novo }) => !e.convidado && e.alunoId && novo && (e.estado !== "reconhecido" || e.alunoId !== e.sugerido) && (e.marcado || profs.has(e.alunoId)))
    .map(({ e, novo }) => ({ id: e.alunoId, r: rostos.get(e.alunoId), novo }))
    .filter(x => x.r?.consentimento && x.r.descritores?.length)
    .map(({ id, r, novo }) => ({ id, dados: { descritores: aprenderDescritor(r.descritores, novo), mini: r.mini, consentimento: r.consentimento } }));
}

// /professor: monta a fonte com os espelhos (equipe + o dele) e grava o pedido de presença que o painel junta.
// O pedido é um por aula: mandar de novo antes do painel juntar soma ao que já estava (ninguém some).
// nuvem = { rostos: Map, enviarPresenca, salvarFotoAula, salvarRosto } (js/professor/nuvem.js).
export function fonteDoProfessor(e, turma, data, nuvem) {
  const id = `${turma.id}_${data}`;
  const checkins = [];
  for (const [aula, ids] of Object.entries(e.espelho?.presencas || {})) {
    const i = aula.lastIndexOf("_");
    for (const alunoId of ids || []) checkins.push({ alunoId, turmaId: aula.slice(0, i), data: aula.slice(i + 1) });
  }
  for (const p of e.pedidos || []) {
    const i = p.id.lastIndexOf("_");
    for (const alunoId of p.alunoIds || []) checkins.push({ alunoId, turmaId: p.id.slice(0, i), data: p.id.slice(i + 1) });
  }
  const alunos = Object.entries(e.alunos || {}).map(([aid, a]) => ({ id: aid, ...a }));
  return {
    alunos, checkins, rostos: nuvem.rostos,
    professores: Object.entries(e.equipe?.professores || {}).map(([pid, p]) => ({ id: pid, nome: p.nome })),
    turmas: Object.entries(e.equipe?.turmas || {}).map(([tid, t]) => ({ id: tid, ...t })),
    dando: pid => !!e.dono && e.dono(turma.id, data) === pid,
    prospectsDaAula: (e.equipe?.experimentais || []).filter(x => aptoNaAula(x, turma, data)).map(x => ({ id: x.id, nome: x.nome })), nomesConvidados: e.equipe?.convidados || [], professorId: e.eu?.id || "",
    async registrar({ lancar = [], convidados = [] }) {
      const antes = (e.pedidos || []).find(p => p.id === id), vistos = new Set(), conv = [];
      for (const c of [...(antes?.convidados || []), ...convidados]) {
        const k = chaveNome(c?.nome);
        if (!k || vistos.has(k)) continue;
        vistos.add(k); conv.push(c.prospectId ? { nome: c.nome, prospectId: c.prospectId } : { nome: c.nome });
      }
      const alunoIds = [...new Set([...(antes?.alunoIds || []), ...lancar.map(l => l.alunoId)])];
      try { await nuvem.enviarPresenca({ turmaId: turma.id, data, professorId: e.eu.id, alunoIds, convidados: conv }); return true; }
      catch (err) { console.error(err); return false; }
    },
    salvarFoto: registro => nuvem.salvarFotoAula(registro),
    // A regra só deixa o professor aprender rosto de aluno das turmas dele (o espelho dele).
    aprender: lista => Promise.all(lista.filter(x => Object.prototype.hasOwnProperty.call(e.alunos || {}, x.id)).map(x => nuvem.salvarRosto(x.id, x.dados)))
  };
}

export function fonteDoPainel(store, turma, data, hojeISO = data) {
  const d = store.dados;
  return {
    alunos: d.alunos, professores: d.professores || [], checkins: d.checkins, turmas: d.turmas || [], rostos: d.rostos,
    prospectsDaAula: experimentaisAptos(d.prospects, d.convidados, d.turmas, turma, data), nomesConvidados: nomesRecentes(d.convidados, hojeISO),
    professorId: turma.professorId || "",
    dando: id => professorDandoAula(d, id, turma.id, data),
    registrar({ lancar = [], convidados = [] }) {
      const dd = store.dados;
      for (const l of lancar) {
        if (dd.checkins.some(c => c.alunoId === l.alunoId && c.turmaId === turma.id && c.data === data)) continue;
        if (professorDandoAula(dd, l.alunoId, turma.id, data)) continue; // quem deu a aula não treinou nela
        dd.checkins.push({ id: store.novoId("c"), alunoId: l.alunoId, turmaId: turma.id, data, hora: turma.horario, origem: l.origem });
      }
      if (convidados.length) {
        registrarConvidados(dd, { turmaId: turma.id, data, convidados }, p => store.novoId(p));
        const novos = prospectsDeConvidados(dd, hojeISO, p => store.novoId(p));
        if (novos.length) (dd.prospects ||= []).push(...novos);
      }
      return store.salvar() !== false;
    },
    salvarFoto: registro => import("../nuvem/dados.js").then(m => m.salvarFotoAula(registro)),
    aprender: store.modo === "painel"
      ? lista => import("../nuvem/dados.js").then(({ salvarRosto }) => Promise.all(lista.map(x => salvarRosto(x.id, x.dados))))
      : null
  };
}
