import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { categoriaPelaIdade, turmasParaExperimental } from "../js/logica/prospects.js";
import { categoriaDoProspect } from "../js/logica/regras-cadastro.js";

test("categoria pela idade: até 15 anos é kids", () => {
  assert.equal(categoriaPelaIdade("2017-03-10", "2026-12-14"), "kids");
  assert.equal(categoriaPelaIdade("2010-12-14", "2026-12-14"), "adulto"); // fez 16 hoje
  assert.equal(categoriaPelaIdade("2010-12-15", "2026-12-14"), "kids");
  assert.equal(categoriaPelaIdade("", "2026-12-14"), null);
});

test("turmas do dia para a experimental, só da categoria, por horário", () => {
  const turmas = [{ id: "n", diaSemana: 1, horario: "19:00", categoria: "adulto" }, { id: "m", diaSemana: 1, horario: "07:00" },
    { id: "k", diaSemana: 1, horario: "17:00", categoria: "kids" }, { id: "x", diaSemana: 2, horario: "19:00", categoria: "adulto" }];
  assert.deepEqual(turmasParaExperimental(turmas, "2026-12-14", "adulto").map(t => t.id), ["m", "n"]);
  assert.deepEqual(turmasParaExperimental(turmas, "2026-12-14", "kids").map(t => t.id), ["k"]);
  assert.deepEqual(turmasParaExperimental(turmas, "2026-12-14", null).map(t => t.id), ["m", "k", "n"]);
});

test("categoria do prospect: a escolhida no cadastro vale antes da turma", () => {
  const turmas = [{ id: "k", categoria: "kids" }];
  assert.equal(categoriaDoProspect({ categoria: "adulto", experimental: { turmaId: "k" } }, turmas), "adulto");
  assert.equal(categoriaDoProspect({ experimental: { turmaId: "k" } }, turmas), "kids");
  assert.equal(categoriaDoProspect({ categoria: "kids" }, turmas), "kids");
});

test("formulário do prospect: nascimento, categoria e a aula experimental", async () => {
  const s = await readFile(new URL("../js/telas/operacao.js", import.meta.url), "utf8");
  for (const t of ['id="ps-nasc"', 'id="ps-cat"', 'id="ps-dia"', "data-ps-turma", "turmasParaExperimental("]) assert.ok(s.includes(t), t);
});
