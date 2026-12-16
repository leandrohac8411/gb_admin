// Mensalidades: status e resumo de uma competência (YYYY-MM). Alunos trancados ficam de fora.
export function statusMensalidade(m, hojeISO) {
  if (m.pagoEm) return "pago";
  return m.vencimento < hojeISO ? "atrasado" : "pendente";
}

export function resumoFinanceiro(mensalidades, alunos, competencia, hojeISO) {
  const ativos = new Set(alunos.filter(a => a.status === "ativo").map(a => a.id));
  const r = { previsto: 0, recebido: 0, pendente: 0, atrasado: 0, inadimplentes: [] };
  for (const m of mensalidades) {
    if (m.competencia !== competencia || !ativos.has(m.alunoId)) continue;
    const v = Number(m.valor) || 0, s = statusMensalidade(m, hojeISO);
    r.previsto += v;
    if (s === "pago") r.recebido += v;
    else if (s === "pendente") r.pendente += v;
    else { r.atrasado += v; if (!r.inadimplentes.includes(m.alunoId)) r.inadimplentes.push(m.alunoId); }
  }
  return r;
}

// Alunos ativos com qualquer mensalidade atrasada (de qualquer mês).
export function inadimplentes(mensalidades, alunos, hojeISO) {
  const ativos = new Set(alunos.filter(a => a.status === "ativo").map(a => a.id));
  return [...new Set(mensalidades.filter(m => ativos.has(m.alunoId) && statusMensalidade(m, hojeISO) === "atrasado").map(m => m.alunoId))];
}

// Todas as mensalidades vencidas e sem pagamento (não só a mais recente), da mais antiga para a mais nova.
// Serve para a lista do painel (m com alunoId) e para o espelho do portal (fin.aPagar).
const MESES_TX = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const reaisTx = v => `R$ ${(Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export function atrasadas(lista, hojeISO) {
  const itens = (lista || []).filter(m => statusMensalidade(m, hojeISO) === "atrasado")
    .sort((x, y) => x.vencimento.localeCompare(y.vencimento))
    .map(m => ({ ...m, dias: Math.round((Date.parse(hojeISO) - Date.parse(m.vencimento)) / 864e5) }));
  return { itens, qtd: itens.length, total: Math.round(itens.reduce((s, m) => s + (Number(m.valor) || 0), 0) * 100) / 100 };
}

// "a mensalidade de setembro de 2026 (R$ 280,00)" ou "as mensalidades de dezembro de 2025, janeiro e fevereiro de 2026 (total R$ 300,00)".
export function textoDoAtraso(r) {
  if (!r?.qtd) return "";
  const meses = mesesDoAtraso(r);
  return r.qtd === 1 ? `a mensalidade de ${meses} (${reaisTx(r.total)})` : `as mensalidades de ${meses} (total ${reaisTx(r.total)})`;
}

// Só os meses: "setembro e novembro de 2026", "dezembro de 2025, janeiro de 2026".
export function mesesDoAtraso(r) {
  if (!r?.qtd) return "";
  const porAno = [];
  for (const m of r.itens) {
    const [ano, mes] = String(m.competencia || m.vencimento).split("-");
    const g = porAno.at(-1)?.ano === ano ? porAno.at(-1) : (porAno.push({ ano, meses: [] }), porAno.at(-1));
    const nome = MESES_TX[Number(mes) - 1];
    if (!g.meses.includes(nome)) g.meses.push(nome);
  }
  const lista = l => (l.length > 1 ? `${l.slice(0, -1).join(", ")} e ${l.at(-1)}` : l[0]);
  return porAno.map(g => `${lista(g.meses)} de ${g.ano}`).join(", ");
}
