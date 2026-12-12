// Taxa de matrícula: cobrança própria do aluno novo (marcada no cadastro, com o valor). Fica junto das
// mensalidades (tipo "matricula") para entrar no Financeiro, no caixa e nos Pagamentos do portal (Pix),
// mas não é mensalidade: não cobre mês, não impede lançar a mensalidade, não é gerada sozinha, não pausa
// o portal por atraso e não muda de valor junto com o plano. Sem a caixa marcada, nada é cobrado.
export const TIPO_MATRICULA = "matricula";
export const ROTULO_TAXA = "Taxa de matrícula";

export const ehTaxaMatricula = m => m?.tipo === TIPO_MATRICULA;
export const soMensalidades = lista => (lista || []).filter(m => !ehTaxaMatricula(m));

export const taxaDeMatricula = ({ id, alunoId, hojeISO, valor }) =>
  ({ id, alunoId, tipo: TIPO_MATRICULA, competencia: hojeISO.slice(0, 7), vencimento: hojeISO, valor, pagoEm: null, forma: null });

// "150", "150,00", "1.500,50" ou "80.5" → número; vazio, zero, negativo ou texto → null.
export function valorDaTaxa(texto) {
  let s = String(texto ?? "").trim().replace(/^R\$\s*/, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const v = Math.round(Number(s) * 100) / 100;
  return v > 0 ? v : null;
}
