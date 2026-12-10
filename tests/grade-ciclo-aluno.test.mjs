// Grade do aluno: o cartão do ciclo mostra o tema da aula daquele dia (seg/ter = A, qua/qui = B).
import { test } from "node:test";
import assert from "node:assert/strict";
import { temaDoDia } from "../js/aluno/logica/ciclo.js";

const curriculo = { "GB1-15": { aulaA: { tema: "Guarda por cima: Abrir a guarda em pé e leg drag" }, aulaB: { tema: "Guarda por cima: Abrir a guarda de joelhos" } },
  "GB1-16": { aulaA: { tema: "Saídas da montada" } } };

test("quarta-feira mostra o tema da Aula B (antes mostrava sempre a A)", () => {
  assert.deepEqual(temaDoDia(curriculo, "GB1", 15, "2026-12-09"), { aula: "B", tema: "Guarda por cima: Abrir a guarda de joelhos" });
});
test("segunda-feira mostra o tema da Aula A", () => {
  assert.deepEqual(temaDoDia(curriculo, "GB1", 15, "2026-12-07"), { aula: "A", tema: "Guarda por cima: Abrir a guarda em pé e leg drag" });
});
test("sexta e sábado (sem aula A/B fixa): a primeira cadastrada", () => {
  assert.deepEqual(temaDoDia(curriculo, "GB1", 15, "2026-12-11"), { aula: "A", tema: "Guarda por cima: Abrir a guarda em pé e leg drag" });
});
test("aula do dia sem tema cadastrado: usa a outra da semana", () => {
  assert.deepEqual(temaDoDia(curriculo, "GB1", 16, "2026-12-16"), { aula: "A", tema: "Saídas da montada" });
  assert.deepEqual(temaDoDia(curriculo, "GB1", 3, "2026-12-16"), { aula: null, tema: "" });
});
