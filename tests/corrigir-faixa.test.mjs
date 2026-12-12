// Corrigir faixa e graus de um aluno já cadastrado (erro de digitação): muda a ficha e o último registro
// de graduação, sem criar graduação nova nem mexer nas datas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { corrigirFaixa } from "../js/logica/graduacao.js";

const kid = () => ({ id: "k", categoria: "kids", faixa: "cinza", graus: 4, desdeFaixa: "2026-12-12", ultimaGraduacao: "2026-12-12" });

test("corrige os graus no aluno e no último registro", () => {
  const a = kid(), d = { alunos: [a], graduacoes: [{ alunoId: "x", data: "2026-12-13", faixa: "azul", graus: 1 }, { alunoId: "k", data: "2026-12-12", faixa: "cinza", graus: 4 }] };
  assert.equal(corrigirFaixa(d, a, "cinza", 6, "2026-12-12"), true);
  assert.equal(a.graus, 6);
  assert.deepEqual(d.graduacoes[1], { alunoId: "k", data: "2026-12-12", faixa: "cinza", graus: 6 });
  assert.equal(d.graduacoes.length, 2);
  assert.equal(a.ultimaGraduacao, "2026-12-12");
});

test("sem registro anterior, grava um com a data de hoje", () => {
  const a = kid(), d = { alunos: [a], graduacoes: [] };
  corrigirFaixa(d, a, "cinza-preta", 2, "2026-12-14");
  assert.deepEqual([a.faixa, a.graus], ["cinza-preta", 2]);
  assert.deepEqual(d.graduacoes, [{ alunoId: "k", data: "2026-12-14", faixa: "cinza-preta", graus: 2 }]);
});

test("nada muda: não mexe em nada", () => {
  const a = kid(), d = { alunos: [a], graduacoes: [] };
  assert.equal(corrigirFaixa(d, a, "cinza", 4, "2026-12-14"), false);
  assert.equal(d.graduacoes.length, 0);
});

test("graus acima do que a faixa comporta ficam no máximo; faixa de outra categoria é recusada", () => {
  const a = kid(), d = { alunos: [a], graduacoes: [] };
  corrigirFaixa(d, a, "cinza", 30, "2026-12-14");
  assert.equal(a.graus, 11);
  assert.equal(corrigirFaixa(d, a, "roxa", 1, "2026-12-14"), false);
  assert.equal(a.faixa, "cinza");
});

test("Editar aluno mostra Faixa e Graus também na edição", async () => {
  const s = await readFile(new URL("../js/telas/alunos.js", import.meta.url), "utf8");
  assert.doesNotMatch(s, /\$\{novo \? `<div class="field"><label for="f-faixa">/);
  assert.match(s, /corrigirFaixa\(/);
});
