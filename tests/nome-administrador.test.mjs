// Dono da academia aparece como "Administrador" (antes "Responsável", que confundia com o responsável do aluno kids).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("academia nova: o convite do dono vem com o nome Administrador", () => {
  const s = readFileSync("js/nuvem/academias.js", "utf8");
  assert.ok(s.includes('papel: "dono", nome: "Administrador"'));
});

test("painel: o dono aparece como Administrador, inclusive em academia já criada como Responsável", () => {
  const s = readFileSync("js/telas/index.js", "utf8");
  assert.ok(s.includes('membro?.papel === "dono" ? "Administrador"'));
  assert.ok(s.includes('membro?.nome === "Responsável" ? "Administrador"'));
});
