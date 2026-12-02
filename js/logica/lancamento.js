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
  return (mensalidades || []).find(m => m.alunoId === alunoId && m.competencia < comp && mesesCobertos(m).includes(comp)) || null;
}

export function cobertosNoMes(mensalidades, comp) {
  const vistos = new Set(), r = [];
  for (const m of mensalidades || []) {
    if (m.competencia >= comp || vistos.has(m.alunoId) || !mesesCobertos(m).includes(comp)) continue;
    vistos.add(m.alunoId); r.push({ alunoId: m.alunoId, mensalidade: m });
  }
  return r;
}

export function ultimoPagamento(mensalidades, alunoId) {
  return (mensalidades || []).filter(m => m.alunoId === alunoId && m.pagoEm).sort((a, b) => b.pagoEm.localeCompare(a.pagoEm) || b.competencia.localeCompare(a.competencia))[0] || null;
}

// O plano do próprio aluno usa o valor dele (desconto de irmão ou valor combinado); outro plano, o valor do plano.
export const valorSugerido = (aluno, plano) => (!plano || plano.id === aluno?.plano ? Number(aluno?.valor) || 0 : Number(plano.valor) || 0);

export function problemaNoLancamento(mensalidades, alunoId, comp, meses) {
  const novos = mesesCobertos({ competencia: comp, meses });
  for (const c of novos) {
    const mesmo = (mensalidades || []).find(m => m.alunoId === alunoId && m.competencia === c);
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
