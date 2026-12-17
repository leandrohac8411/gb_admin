// Auditoria, tela do dono: quem anda usando, e o que cada professor está devendo.
// As pendências do professor são as mesmas que ele vê no Início do portal dele (mesma conta, mesma janela):
// o dono nunca cobra o que o professor não viu como pendência.
import { espelhoEquipe, espelhoProfessor } from "./portal-equipe.js";
import { montarEstadoProfessor, resumoDoInicio } from "./portal-professor.js";
import { paraAvaliarSemana } from "./avaliacao-professor.js";
import { somarDias } from "./datas.js";

const DIA = 864e5;
const chaveDe = ev => (ev.pessoaId ? `${ev.app}:${ev.pessoaId}` : `${ev.app}:${ev.uid}`);

// Uma linha por pessoa (por app): última vez vista, entradas e ações nos últimos 30 dias. Mais parado primeiro.
export function resumoPorPessoa(eventos, agoraMs = Date.now()) {
  const desde = agoraMs - 30 * DIA, mapa = new Map();
  for (const ev of eventos || []) {
    const k = chaveDe(ev);
    const p = mapa.get(k) || { chave: k, nome: ev.nome || "Alguém", app: ev.app, papel: ev.papel || "", perfil: ev.perfil || "", pessoaId: ev.pessoaId || null,
      uid: ev.uid, ultimo: 0, entradas30: 0, acoes30: 0, ultimaAcao: null };
    p.ultimo = Math.max(p.ultimo, ev.em || 0);
    if ((ev.em || 0) >= desde) { if (ev.tipo === "entrou") p.entradas30++; else p.acoes30++; }
    if (ev.tipo !== "entrou" && (!p.ultimaAcao || (ev.em || 0) > p.ultimaAcao.em)) p.ultimaAcao = ev;
    mapa.set(k, p);
  }
  return [...mapa.values()].sort((a, b) => a.ultimo - b.ultimo);
}

// O mesmo "e" que o portal do professor monta, a partir dos dados do painel.
export function estadoDoProfessorNoPainel(d, professor, hojeISO) {
  const equipe = espelhoEquipe(d, hojeISO), espelho = espelhoProfessor(d, professor, hojeISO);
  const e = montarEstadoProfessor({ equipe, espelho }, professor.id, hojeISO, "23:59");
  return { ...e, espelho, pedidos: [], presentes: (turmaId, data) => espelho.presencas?.[`${turmaId}_${data}`] || [] };
}

// presenca: aulas dele dos últimos 7 dias sem presença; avaliar: adultos da semana sem avaliação;
// fotos30/aulas30: fotos que ele postou (pela auditoria) contra as aulas que ele deu em 30 dias (só informação).
export function pendenciasDoProfessor(d, professor, hojeISO, feitas = [], eventos = []) {
  const e = estadoDoProfessorNoPainel(d, professor, hojeISO);
  const presenca = resumoDoInicio(e, hojeISO, "23:59").pendencias.length;
  const avaliar = paraAvaliarSemana(e, hojeISO, feitas).filter(x => !x.feita).length;
  const desde = somarDias(hojeISO, -30);
  const aulas30 = (e.aulasPassadas || []).filter(a => a.data >= desde).length;
  const fotos = new Set((eventos || []).filter(ev => ev.acao === "foto-aula" && ev.pessoaId === professor.id && ev.alvo?.id).map(ev => ev.alvo.id));
  return { presenca, avaliar, aulas30, fotos30: fotos.size };
}

// entrou | sem-entrada (tem conta, nenhuma entrada desde que a auditoria começou) | sem-conta.
export function situacaoDoAluno(aluno, temConta, eventos, inicioMs = null) {
  const minhas = (eventos || []).filter(ev => ev.app === "aluno" && ev.pessoaId === aluno.id);
  if (minhas.length) {
    const ultimo = Math.max(...minhas.map(ev => ev.em || 0));
    return { tipo: "entrou", ultimo, diario: minhas.some(ev => ev.acao === "diario"), acoes: minhas.filter(ev => ev.tipo === "acao").length };
  }
  if (!temConta) return { tipo: "sem-conta", texto: "ainda não criou a conta" };
  const ini = inicioMs ?? Math.min(...(eventos || []).map(ev => ev.em || Date.now()), Date.now());
  const dt = new Date(ini);
  return { tipo: "sem-entrada", texto: `sem entrada desde ${String(dt.getDate()).padStart(2, "0")}/${String(dt.getMonth() + 1).padStart(2, "0")}` };
}
