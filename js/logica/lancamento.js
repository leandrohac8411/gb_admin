// A taxa de matrícula fica junto das mensalidades, mas não entra nas regras de mês (cobertura, lançamento, geração).
import { soMensalidades } from "./taxa-matricula.js";
// Novo lançamento do Financeiro: a mensalidade guarda o plano pago (planoId) e quantos meses cobre (meses).
// Um trimestral lançado em dezembro cobre dezembro, janeiro e fevereiro: nesses meses o aluno aparece
// como "coberto" e não dá para lançar de novo.
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const mesTexto = comp => { const [a, m] = comp.split("-").map(Number); return `${MESES[m - 1]} de ${a}`; };
const maiuscula = s => s[0].toUpperCase() + s.slice(1);

export function somarMes(comp, n) {
  const [a, m] = comp.split("-").map(Number), t = a * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, "0")}`;
}

export const mesesCobertos = m => Array.from({ length: Math.max(1, Number(m?.meses) || 1) }, (_, i) => somarMes(m.competencia, i));

// O lançamento de um mês anterior que cobre este mês (trimestral, semestral, anual).
export function coberturaDe(mensalidades, alunoId, comp) {
  return soMensalidades(mensalidades).find(m => m.alunoId === alunoId && m.competencia < comp && mesesCobertos(m).includes(comp)) || null;
}

export function cobertosNoMes(mensalidades, comp) {
  const vistos = new Set(), r = [];
  for (const m of soMensalidades(mensalidades)) {
    if (m.competencia >= comp || vistos.has(m.alunoId) || !mesesCobertos(m).includes(comp)) continue;
    vistos.add(m.alunoId); r.push({ alunoId: m.alunoId, mensalidade: m });
  }
  return r;
}

export function ultimoPagamento(mensalidades, alunoId) {
  return soMensalidades(mensalidades).filter(m => m.alunoId === alunoId && m.pagoEm).sort((a, b) => b.pagoEm.localeCompare(a.pagoEm) || b.competencia.localeCompare(a.competencia))[0] || null;
}

// O plano do próprio aluno usa o valor dele (desconto de irmão ou valor combinado); outro plano, o valor do plano.
export const valorSugerido = (aluno, plano) => (!plano || plano.id === aluno?.plano ? Number(aluno?.valor) || 0 : Number(plano.valor) || 0);

export function problemaNoLancamento(mensalidades, alunoId, comp, meses) {
  const novos = mesesCobertos({ competencia: comp, meses });
  for (const c of novos) {
    const mesmo = soMensalidades(mensalidades).find(m => m.alunoId === alunoId && m.competencia === c);
    if (mesmo) return `Esse aluno já tem lançamento em ${mesTexto(c)}.`;
    const cob = coberturaDe(mensalidades, alunoId, c);
    if (cob) return `${maiuscula(mesTexto(c))} já está pago pelo lançamento de ${mesTexto(cob.competencia)} (${cob.meses} meses).`;
  }
  return "";
}

export function montarLancamento({ id, alunoId, competencia, vencimento, valor, plano, pagoEm = null, forma = null }) {
  return { id, alunoId, competencia, vencimento, valor, planoId: plano?.id || null, meses: Math.max(1, Number(plano?.meses) || 1),
    pagoEm: pagoEm || null, forma: pagoEm ? forma || null : null };
}

// Geração automática: a mensalidade do mês para cada aluno ativo que ainda não tem lançamento nem está
// coberto por um plano de mais meses. Valor e dia de vencimento são os da ficha do aluno; o id é fixo
// (aluno + mês) para dois aparelhos abertos ao mesmo tempo não criarem duas. Desliga em Configurações.
// Plano trimestral/semestral/anual só renova quando o período anterior acaba.
const ultimoDia = comp => { const [a, m] = comp.split("-").map(Number); return new Date(Date.UTC(a, m, 0)).getUTCDate(); };
export function mensalidadesQueFaltam(dados, comp) {
  if (dados?.config?.gerarMensalidades === false) return [];
  const planoDe = id => (dados.planos || []).find(p => p.id === id), alunos = new Map((dados.alunos || []).map(a => [a?.id, a]));
  // Lançamento antigo, de antes do campo "meses": vale pelo plano atual do aluno (o trimestral não é cobrado de novo).
  const ms = soMensalidades(dados?.mensalidades).map(m => m.meses == null && (planoDe(alunos.get(m.alunoId)?.plano)?.meses || 1) > 1
    ? { ...m, meses: planoDe(alunos.get(m.alunoId).plano).meses } : m), novas = [];
  for (const a of dados?.alunos || []) {
    const valor = Number(a?.valor) || 0, plano = planoDe(a?.plano);
    if (a?.status !== "ativo" || valor <= 0 || String(a.desde || "").slice(0, 7) > comp) continue;
    if (problemaNoLancamento(ms, a.id, comp, plano?.meses) || novas.some(m => m.alunoId === a.id)) continue;
    // Plano de vários meses: só a renovação (já pagou antes); sem histórico, quem lança é a recepção.
    if ((Number(plano?.meses) || 1) > 1 && !ms.some(m => m.alunoId === a.id && m.competencia < comp)) continue;
    const dia = Math.min(Number(a.vencimentoDia || dados.config?.vencimentoPadrao) || 10, ultimoDia(comp));
    const m = { ...montarLancamento({ id: `m-${a.id}-${comp}`, alunoId: a.id, competencia: comp, vencimento: `${comp}-${String(dia).padStart(2, "0")}`, valor, plano }), auto: true };
    if (a.exemplo) m.exemplo = true;
    novas.push(m);
  }
  return novas;
}

// Dias de vencimento: início, meio e fim do mês. Aluno antigo com outro dia (1 a 28) continua com o dele.
export const DIAS_VENCIMENTO = [5, 10, 25];
export function opcoesDeVencimento(atual) {
  const d = Number(atual);
  return Number.isInteger(d) && d >= 1 && d <= 28 && !DIAS_VENCIMENTO.includes(d) ? [...DIAS_VENCIMENTO, d].sort((a, b) => a - b) : [...DIAS_VENCIMENTO];
}
