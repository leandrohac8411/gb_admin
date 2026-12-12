// Criança: um segundo contato (nome, parentesco e telefone) para emergência, caso não consiga falar com o responsável.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { outroContato } from "../js/logica/regras-cadastro.js";

test("monta o outro contato com nome, parentesco e telefone", () => {
  assert.deepEqual(outroContato({ cnome: " Maria Souza ", cparentesco: "mãe", ctelefone: " 61 99999-0000 " }),
    { nome: "Maria Souza", parentesco: "mãe", telefone: "61 99999-0000" });
});

test("sem telefone não há outro contato", () => {
  assert.equal(outroContato({ cnome: "Maria", cparentesco: "mãe", ctelefone: "" }), null);
  assert.equal(outroContato({}), null);
});

test("só o telefone já vale (nome é opcional)", () => {
  assert.deepEqual(outroContato({ cnome: "", cparentesco: "pai", ctelefone: "61988887777" }), { parentesco: "pai", telefone: "61988887777" });
});

test("ficha e formulário da criança têm o outro contato", async () => {
  const form = await readFile(new URL("../js/telas/alunos.js", import.meta.url), "utf8");
  assert.match(form, /id="f-ctel"/);
  assert.match(form, /outroContato\(f\)/);
  const ficha = await readFile(new URL("../js/telas/aluno.js", import.meta.url), "utf8");
  assert.match(ficha, /Outro contato/);
});
