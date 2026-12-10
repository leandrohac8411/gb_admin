// Preços do BJJ Core (10/12/2026): o site e o painel do dono mostram os mesmos valores.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PLANOS_BJJCORE } from "../js/logica/bjjcore.js";

test("site: 5 planos com os preços novos", () => {
  const js = readFileSync("site/js/landing-1.js", "utf8");
  for (const [nome, faixa, preco] of [["Start", "Até 50 alunos", 129], ["Growth", "Até 100 alunos", 232], ["Pro", "Até 150 alunos", 298],
    ["Elite", "Até 250 alunos", 399], ["Master", "Acima de 250 alunos", 470]])
    assert.ok(js.includes(`['${nome}','${faixa}',${preco}]`), nome);
  assert.ok(!/149|229|299/.test(js), "sem preço antigo");
});

test("site: 5 colunas no computador e o formulário com as mesmas faixas", () => {
  const h = readFileSync("site/index.html", "utf8");
  assert.ok(h.includes(".plans{display:grid;grid-template-columns:repeat(5,1fr)"));
  assert.ok(h.includes("<option>Até 50 alunos</option><option>Até 100 alunos</option><option>Até 150 alunos</option><option>Até 250 alunos</option><option>Acima de 250 alunos</option>"));
});

test("painel do dono: planos de 50, 100, 150 e 250 alunos com os preços novos", () => {
  assert.deepEqual(PLANOS_BJJCORE.map(p => [p.limiteAlunos, p.valor]), [[50, 129], [100, 232], [150, 298], [250, 399]]);
});

test("formulário de contato aceita as faixas novas (senão chega como 'Não informado')", () => {
  const php = readFileSync("site/demo.php", "utf8");
  assert.ok(php.includes("$FAIXAS = ['Até 50 alunos', 'Até 100 alunos', 'Até 150 alunos', 'Até 250 alunos', 'Acima de 250 alunos'];"));
});

test("dica do celular fala em cinco planos", () => {
  const h = readFileSync("site/index.html", "utf8");
  assert.ok(h.includes("Deslize para comparar os cinco planos") && !h.includes("quatro planos"));
});
