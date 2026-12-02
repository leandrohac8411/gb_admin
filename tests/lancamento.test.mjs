import { test } from "node:test";
import assert from "node:assert/strict";
import { mesesCobertos, coberturaDe, ultimoPagamento, valorSugerido, problemaNoLancamento, montarLancamento, cobertosNoMes } from "../js/logica/lancamento.js";

const planos = [{ id: "Mensal", nome: "Mensal", meses: 1, valor: 280 }, { id: "Trimestral", nome: "Trimestral", meses: 3, valor: 750 }];
const alex = { id: "a1", nome: "Alexandre", plano: "Mensal", valor: 280, status: "ativo" };

test("meses cobertos: um lançamento trimestral cobre o mês dele e os dois seguintes", () => {
  assert.deepEqual(mesesCobertos({ competencia: "2026-12", meses: 3 }), ["2026-12", "2027-01", "2027-02"]);
  assert.deepEqual(mesesCobertos({ competencia: "2026-12" }), ["2026-12"]);
});

test("cobertura: janeiro está coberto pelo trimestral de dezembro; março não", () => {
  const ms = [{ id: "m1", alunoId: "a1", competencia: "2026-12", meses: 3, valor: 750 }];
  assert.equal(coberturaDe(ms, "a1", "2027-01").id, "m1");
  assert.equal(coberturaDe(ms, "a1", "2026-12"), null, "o mês do próprio lançamento não conta como 'coberto'");
  assert.equal(coberturaDe(ms, "a1", "2027-03"), null);
  assert.equal(coberturaDe(ms, "a2", "2027-01"), null);
});

test("lista do mês: quem está coberto por um lançamento de meses anteriores", () => {
  const ms = [{ id: "m1", alunoId: "a1", competencia: "2026-12", meses: 3 }, { id: "m2", alunoId: "a2", competencia: "2027-01" }];
  assert.deepEqual(cobertosNoMes(ms, "2027-01").map(x => [x.alunoId, x.mensalidade.id]), [["a1", "m1"]]);
});

test("último pagamento do aluno: o mais recente que foi pago", () => {
  const ms = [
    { alunoId: "a1", competencia: "2026-10", valor: 280, pagoEm: "2026-10-09", forma: "Pix" },
    { alunoId: "a1", competencia: "2026-11", valor: 280, pagoEm: "2026-11-10", forma: "Dinheiro" },
    { alunoId: "a1", competencia: "2026-12", valor: 280, pagoEm: null }
  ];
  assert.equal(ultimoPagamento(ms, "a1").competencia, "2026-11");
  assert.equal(ultimoPagamento(ms, "a9"), null);
});

test("valor sugerido: plano do aluno usa o valor dele (desconto/combinado); outro plano usa o valor do plano", () => {
  assert.equal(valorSugerido({ ...alex, valor: 170, valorCombinado: true }, planos[0]), 170);
  assert.equal(valorSugerido(alex, planos[1]), 750);
  assert.equal(valorSugerido(alex, null), 280);
});

test("conflito: mês já lançado ou já coberto, em qualquer dos meses do novo lançamento", () => {
  const ms = [{ id: "m1", alunoId: "a1", competencia: "2026-12", meses: 1 }, { id: "m2", alunoId: "a2", competencia: "2026-11", meses: 3 }];
  assert.equal(problemaNoLancamento(ms, "a1", "2026-12", 1), "Esse aluno já tem lançamento em dezembro de 2026.");
  assert.equal(problemaNoLancamento(ms, "a1", "2026-10", 3), "Esse aluno já tem lançamento em dezembro de 2026.");
  assert.equal(problemaNoLancamento(ms, "a2", "2027-01", 1), "Janeiro de 2027 já está pago pelo lançamento de novembro de 2026 (3 meses).");
  assert.equal(problemaNoLancamento(ms, "a1", "2027-01", 3), "");
});

test("montar: guarda o plano, quantos meses cobre e, se já pagou, a data e a forma", () => {
  assert.deepEqual(montarLancamento({ id: "m9", alunoId: "a1", competencia: "2026-12", vencimento: "2026-12-10", valor: 750, plano: planos[1], pagoEm: "2026-12-01", forma: "Pix" }),
    { id: "m9", alunoId: "a1", competencia: "2026-12", vencimento: "2026-12-10", valor: 750, planoId: "Trimestral", meses: 3, pagoEm: "2026-12-01", forma: "Pix" });
  assert.deepEqual(montarLancamento({ id: "m8", alunoId: "a1", competencia: "2026-12", vencimento: "2026-12-10", valor: 280, plano: planos[0] }),
    { id: "m8", alunoId: "a1", competencia: "2026-12", vencimento: "2026-12-10", valor: 280, planoId: "Mensal", meses: 1, pagoEm: null, forma: null });
});
