import { test } from "node:test";
import assert from "node:assert/strict";
import { graduarAluno } from "../js/logica/graduacao.js";

const HOJE = "2026-11-27";

test("grau: soma um grau, marca a data e grava no histórico", () => {
  const a = { id: "a", faixa: "cinza", graus: 1, ultimaGraduacao: "2026-09-01", desdeFaixa: "2026-01-01" };
  const d = { graduacoes: [] };
  const reg = graduarAluno(d, a, { tipo: "grau" }, HOJE);
  assert.deepEqual(reg, { alunoId: "a", data: HOJE, faixa: "cinza", graus: 2 });
  assert.deepEqual([a.graus, a.ultimaGraduacao, a.desdeFaixa], [2, HOJE, "2026-01-01"]);
  assert.deepEqual(d.graduacoes, [reg]);
});

test("faixa: troca a faixa, zera os graus e recomeça o tempo na faixa", () => {
  const a = { id: "b", faixa: "branca", graus: 4, ultimaGraduacao: "2026-09-01", desdeFaixa: "2025-01-01" };
  const d = { graduacoes: [] };
  graduarAluno(d, a, { tipo: "faixa", proxima: "cinza-branca" }, HOJE, { eventoId: "ev1" });
  assert.deepEqual([a.faixa, a.graus, a.desdeFaixa, a.ultimaGraduacao], ["cinza-branca", 0, HOJE, HOJE]);
  assert.deepEqual(d.graduacoes, [{ alunoId: "b", data: HOJE, faixa: "cinza-branca", graus: 0, eventoId: "ev1" }]);
});

test("não gradua o que não dá: 5º grau ou troca sem a faixa nova", () => {
  const a = { id: "c", faixa: "azul", graus: 4 };
  const d = { graduacoes: [] };
  assert.equal(graduarAluno(d, a, { tipo: "grau" }, HOJE), null);
  assert.equal(graduarAluno(d, a, { tipo: "faixa" }, HOJE), null);
  assert.equal(a.graus, 4);
  assert.equal(d.graduacoes.length, 0);
});
