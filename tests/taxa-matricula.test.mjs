// Taxa de matrícula: cobrança própria (tipo "matricula") criada no cadastro do aluno novo quando marcada.
// Entra no Financeiro e no portal (Pix), mas não é mensalidade: não cobre mês, não impede lançar a
// mensalidade, não é gerada sozinha, não pausa o portal e não muda de valor junto com o plano.
import { test } from "node:test";
import assert from "node:assert/strict";
import { taxaDeMatricula, valorDaTaxa, ehTaxaMatricula, soMensalidades, ROTULO_TAXA } from "../js/logica/taxa-matricula.js";
import { problemaNoLancamento, coberturaDe, cobertosNoMes, ultimoPagamento, mensalidadesQueFaltam } from "../js/logica/lancamento.js";
import { atrasoQueBloqueia, espelhoFinanceiro } from "../js/logica/portal-financeiro.js";
import { inadimplentes } from "../js/logica/financeiro.js";

const HOJE = "2026-12-12";

test("taxa criada no dia da matrícula, vencendo no mesmo dia", () => {
  assert.deepEqual(taxaDeMatricula({ id: "m9", alunoId: "a1", hojeISO: HOJE, valor: 150 }),
    { id: "m9", alunoId: "a1", tipo: "matricula", competencia: "2026-12", vencimento: HOJE, valor: 150, pagoEm: null, forma: null });
  assert.equal(ehTaxaMatricula({ tipo: "matricula" }), true);
  assert.equal(ehTaxaMatricula({ competencia: "2026-12" }), false);
  assert.equal(ROTULO_TAXA, "Taxa de matrícula");
});

test("valor digitado: aceita 150, 150,00 e 1.500,50; recusa vazio, zero e texto", () => {
  assert.equal(valorDaTaxa("150"), 150);
  assert.equal(valorDaTaxa("150,00"), 150);
  assert.equal(valorDaTaxa("1.500,50"), 1500.5);
  assert.equal(valorDaTaxa(" 80.5 "), 80.5);
  for (const v of ["", "0", "abc", "-10", null]) assert.equal(valorDaTaxa(v), null, String(v));
});

const taxa = taxaDeMatricula({ id: "tx", alunoId: "a1", hojeISO: HOJE, valor: 150 });
test("só mensalidades: tira a taxa", () => {
  const m = { id: "m1", alunoId: "a1", competencia: "2026-12" };
  assert.deepEqual(soMensalidades([taxa, m]), [m]);
});

test("taxa não impede lançar a mensalidade do mês nem conta como cobertura", () => {
  assert.equal(problemaNoLancamento([taxa], "a1", "2026-12", 1), "");
  assert.equal(coberturaDe([{ ...taxa, competencia: "2026-11" }], "a1", "2026-12"), null);
  assert.deepEqual(cobertosNoMes([{ ...taxa, competencia: "2026-11" }], "2026-12"), []);
  assert.equal(ultimoPagamento([{ ...taxa, pagoEm: HOJE }], "a1"), null);
});

test("geração automática: a taxa não substitui a mensalidade do mês", () => {
  const d = { alunos: [{ id: "a1", status: "ativo", valor: 280, desde: "2026-12-12", plano: "Mensal", vencimentoDia: 10 }],
    planos: [{ id: "Mensal", meses: 1 }], mensalidades: [taxa], config: {} };
  assert.equal(mensalidadesQueFaltam(d, "2026-12").length, 1);
});

test("taxa atrasada não pausa o portal, mas o aluno aparece devendo", () => {
  const velha = { ...taxa, vencimento: "2026-11-01" };
  const d = { mensalidades: [velha] };
  assert.equal(atrasoQueBloqueia(d, { id: "a1" }, HOJE), null);
  assert.deepEqual(inadimplentes([velha], [{ id: "a1", status: "ativo" }], HOJE), ["a1"]);
});

test("portal do aluno: a taxa aparece em Pagamentos com o tipo, para o rótulo", () => {
  const fin = espelhoFinanceiro({ mensalidades: [taxa], planos: [] }, { id: "a1" }, HOJE);
  assert.equal(fin.aPagar[0].tipo, "matricula");
});
