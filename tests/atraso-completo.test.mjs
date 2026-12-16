// Atraso completo: todas as mensalidades em aberto vencidas (não só a mais recente), no painel, na cobrança e no portal.
import { test } from "node:test";
import assert from "node:assert/strict";
import { atrasadas, textoDoAtraso } from "../js/logica/financeiro.js";
import { mensagemDeCobranca } from "../js/logica/modelos.js";
import { gerarDados } from "../js/dados-ficticios.js";

const HOJE = "2026-12-16";
const m = (id, competencia, vencimento, valor, pagoEm = null) => ({ id, alunoId: "a1", competencia, vencimento, valor, pagoEm });
const lista = [m("m1", "2026-09", "2026-09-10", 280), m("m2", "2026-10", "2026-10-10", 280, "2026-10-09"), m("m3", "2026-11", "2026-11-10", 300), m("m4", "2026-12", "2026-12-20", 300)];

test("atrasadas: todas as vencidas sem pagamento, da mais antiga para a mais nova, com total e dias", () => {
  const r = atrasadas(lista, HOJE);
  assert.deepEqual(r.itens.map(x => x.id), ["m1", "m3"]);
  assert.equal(r.qtd, 2); assert.equal(r.total, 580);
  assert.equal(r.itens[0].dias, 97);
  assert.deepEqual(atrasadas([m("x", "2026-12", "2026-12-20", 1)], HOJE), { itens: [], qtd: 0, total: 0 });
});

test("textoDoAtraso: uma ou várias, com os meses e o total", () => {
  assert.equal(textoDoAtraso(atrasadas(lista, HOJE)), "as mensalidades de setembro e novembro de 2026 (total R$ 580,00)");
  assert.equal(textoDoAtraso(atrasadas([lista[0]], HOJE)), "a mensalidade de setembro de 2026 (R$ 280,00)");
  assert.equal(textoDoAtraso(atrasadas([m("a", "2025-12", "2025-12-10", 100), m("b", "2026-01", "2026-01-10", 100), m("c", "2026-02", "2026-02-10", 100)], HOJE)),
    "as mensalidades de dezembro de 2025, janeiro e fevereiro de 2026 (total R$ 300,00)");
});

test("cobrança: o texto diz quais meses estão em aberto", () => {
  const d = gerarDados(HOJE), a = d.alunos.find(x => x.categoria !== "kids" && x.telefone);
  d.mensalidades = lista.map(x => ({ ...x, alunoId: a.id }));
  const t = mensagemDeCobranca(a, d, HOJE).texto;
  assert.match(t, /setembro e novembro de 2026 \(total R\$ 580,00\)/);
});

test("portal e painel mostram todas as atrasadas", async () => {
  const { readFileSync } = await import("node:fs");
  const ini = readFileSync("js/aluno/telas/inicio.js", "utf8");
  assert.match(ini, /mensalidades em atraso/);
  assert.match(ini, /atrasadas\(e\.financeiro\?\.aPagar, hoje\)/);
  const al = readFileSync("js/telas/aluno.js", "utf8");
  assert.match(al, /atraso\.itens\.map\(x => minhas\.find/, "atrasadas antigas entram na lista de mensalidades");
  assert.match(al, /Cobrar no WhatsApp/);
  const { mesesDoAtraso } = await import("../js/logica/financeiro.js");
  assert.equal(mesesDoAtraso(atrasadas(lista, HOJE)), "setembro e novembro de 2026");
});
