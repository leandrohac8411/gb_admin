import { test } from "node:test";
import assert from "node:assert/strict";
import { espelhoFinanceiro, avisoDoInicio, abaInicial, situacaoDoPortal, brCodePix, crc16, juntarAvisosPagamento } from "../js/logica/portal-financeiro.js";

const planos = [{ id: "Mensal", nome: "Mensal", meses: 1, valor: 280 }, { id: "Trimestral", nome: "Trimestral", meses: 3, valor: 750 },
  { id: "Cartao", nome: "Mensal no cartão", meses: 1, valor: 260, cobranca: "cartao" }];
const ana = { id: "a1", nome: "Ana", plano: "Mensal", valor: 280, status: "ativo" };
const m = (id, competencia, extra = {}) => ({ id, alunoId: "a1", competencia, vencimento: `${competencia}-10`, valor: 280, pagoEm: null, forma: null, ...extra });

test("espelho: só as mensalidades do próprio aluno, a pagar e pagas (mais recente primeiro)", () => {
  const d = { planos, mensalidades: [m("m1", "2026-10", { pagoEm: "2026-10-09", forma: "Pix" }), m("m2", "2026-11", { pagoEm: "2026-11-08", forma: "Dinheiro" }),
    m("m3", "2026-12"), { ...m("x", "2026-12"), alunoId: "a2" }] };
  const f = espelhoFinanceiro(d, ana, "2026-12-08");
  assert.deepEqual(f.aPagar.map(x => x.id), ["m3"]);
  assert.deepEqual(f.pagos.map(x => x.id), ["m2", "m1"]);
  assert.equal(f.pagos[0].forma, "Dinheiro");
  assert.equal(f.cobranca, "manual");
  assert.equal(f.cobertoAte, null);
});

test("espelho: pagos só dos últimos 12 meses", () => {
  const d = { planos, mensalidades: [m("velha", "2025-10", { pagoEm: "2025-10-09" }), m("nova", "2026-01", { pagoEm: "2026-01-09" })] };
  assert.deepEqual(espelhoFinanceiro(d, ana, "2026-12-08").pagos.map(x => x.id), ["nova"]);
});

test("espelho: plano trimestral pago mostra até quando está coberto", () => {
  const bia = { ...ana, plano: "Trimestral" };
  const d = { planos, mensalidades: [m("t", "2026-11", { meses: 3, valor: 750, pagoEm: "2026-11-05", planoId: "Trimestral" })] };
  const f = espelhoFinanceiro(d, bia, "2026-12-08");
  assert.equal(f.cobertoAte, "2027-01");
  assert.equal(f.pagos[0].meses, 3);
});

test("espelho: aviso de 'já paguei' vai junto da mensalidade a pagar", () => {
  const d = { planos, mensalidades: [m("m3", "2026-12", { avisoPago: "2026-12-07" })] };
  assert.equal(espelhoFinanceiro(d, ana, "2026-12-08").aPagar[0].avisado, "2026-12-07");
});

test("situação: atrasado, vence logo (5 dias), em dia, coberto e cartão", () => {
  const base = { cobranca: "manual", cobertoAte: null, pagos: [] };
  assert.equal(situacaoDoPortal({ ...base, aPagar: [m("a", "2026-11")] }, "2026-12-08").tipo, "atrasado");
  assert.equal(situacaoDoPortal({ ...base, aPagar: [m("b", "2026-12")] }, "2026-12-05").tipo, "vence");
  assert.equal(situacaoDoPortal({ ...base, aPagar: [m("b", "2026-12")] }, "2026-12-01").tipo, "aPagar");
  assert.equal(situacaoDoPortal({ ...base, aPagar: [] }, "2026-12-08").tipo, "emDia");
  assert.equal(situacaoDoPortal({ ...base, aPagar: [], cobertoAte: "2027-01" }, "2026-12-08").tipo, "coberto");
  assert.equal(situacaoDoPortal({ ...base, cobranca: "cartao", aPagar: [m("b", "2026-12")] }, "2026-12-08").tipo, "cartao");
});

test("aviso do Início: só atrasado ou vencendo em até 5 dias; cartão só quando atrasa", () => {
  const base = { cobranca: "manual", cobertoAte: null, pagos: [] };
  assert.equal(avisoDoInicio({ ...base, aPagar: [m("b", "2026-12")] }, "2026-12-01"), null);
  assert.equal(avisoDoInicio({ ...base, aPagar: [m("b", "2026-12")] }, "2026-12-05").tipo, "vence");
  assert.equal(avisoDoInicio({ ...base, aPagar: [m("a", "2026-11")] }, "2026-12-08").tipo, "atrasado");
  assert.equal(avisoDoInicio({ ...base, cobranca: "cartao", aPagar: [m("b", "2026-12")] }, "2026-12-08"), null);
  assert.equal(avisoDoInicio({ ...base, cobranca: "cartao", aPagar: [m("a", "2026-11")] }, "2026-12-08").tipo, "atrasado");
  assert.equal(avisoDoInicio(null, "2026-12-08"), null);
});

test("aba inicial: 'A pagar' quando tem algo; senão 'Pagos'", () => {
  assert.equal(abaInicial({ aPagar: [m("b", "2026-12")], pagos: [] }), "aPagar");
  assert.equal(abaInicial({ aPagar: [], pagos: [] }), "pagos");
});

test("Pix copia e cola: formato do Banco Central com valor e CRC", () => {
  assert.equal(crc16("123456789"), "29B1");
  const c = brCodePix({ chave: "contato@academia.com", nome: "Academia São José", cidade: "Brasília", valor: 280, txid: "a1 2026-12" });
  assert.ok(c.startsWith("000201"));
  assert.ok(c.includes("0014br.gov.bcb.pix0120contato@academia.com"));
  assert.ok(c.includes("5406280.00"));
  assert.ok(c.includes("5303986") && c.includes("5802BR"));
  assert.ok(c.includes("5917ACADEMIA SAO JOSE"), "nome sem acento e em maiúsculas");
  assert.ok(c.includes("6008BRASILIA"));
  assert.ok(c.includes("62120508A1202612"), "txid só letras e números");
  assert.equal(c.slice(-4), crc16(c.slice(0, -4)));
  assert.equal(brCodePix({ chave: "", nome: "x", cidade: "y", valor: 1 }), "");
  assert.ok(brCodePix({ chave: "k", nome: "x", cidade: "y", valor: 1, txid: "2026-12 André Ávila" }).includes("0516202612ANDREAVILA"), "txid sem acento");
});

test("'já paguei' do portal: marca a mensalidade do próprio aluno e apaga o pedido", () => {
  const ms = [m("m3", "2026-12"), m("pago", "2026-11", { pagoEm: "2026-11-08" })];
  const pedidos = [
    { id: "a1_m3", alunoId: "a1", mensalidadeId: "m3", criadoEm: Date.UTC(2026, 11, 7, 15) },
    { id: "a2_m3", alunoId: "a2", mensalidadeId: "m3", criadoEm: Date.UTC(2026, 11, 7) },
    { id: "a1_pago", alunoId: "a1", mensalidadeId: "pago", criadoEm: Date.UTC(2026, 11, 7) },
    { id: "a1_sumiu", alunoId: "a1", mensalidadeId: "sumiu", criadoEm: Date.UTC(2026, 11, 7) }
  ];
  const r = juntarAvisosPagamento(ms, pedidos);
  assert.equal(r.mudou, true);
  assert.equal(ms[0].avisoPago, "2026-12-07");
  assert.equal(ms[1].avisoPago, undefined);
  assert.deepEqual(r.apagar.sort(), ["a1_m3", "a1_pago", "a1_sumiu", "a2_m3"]);
  assert.equal(juntarAvisosPagamento(ms, [{ id: "a1_m3", alunoId: "a1", mensalidadeId: "m3", criadoEm: Date.UTC(2026, 11, 7) }]).mudou, false, "aviso repetido não muda nada");
});
