// Portal: troca de perfil da família pela foto (plano 2026-12-11, tarefa 11).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { listaDePerfis, perfilInicial, acessoDoPerfil, chaveDoPerfil } from "../js/aluno/logica/perfis.js";

const acesso = { alunoId: "a1", nome: "Leo Lima", ativo: true, academiaId: "gb", kids: ["k1", "k2"],
  perfis: { a1: { nome: "Leo Lima", kids: false }, k2: { nome: "Pedro Lima", kids: true }, k1: { nome: "Ana Lima", kids: true } } };

test("lista: o principal primeiro, depois os outros em ordem alfabética", () => {
  assert.deepEqual(listaDePerfis(acesso).map(p => p.id), ["a1", "k1", "k2"]);
  assert.deepEqual(listaDePerfis({ alunoId: "a1", nome: "Leo" }), [{ id: "a1", nome: "Leo", kids: false }]);
});

test("perfil ao abrir: o guardado, se ainda está no login; senão o principal", () => {
  assert.equal(perfilInicial(acesso, "k1"), "k1");
  assert.equal(perfilInicial(acesso, "k9"), "a1");
  assert.equal(perfilInicial(acesso, null), "a1");
  assert.equal(perfilInicial({ alunoId: "a1" }, "k1"), "a1");
});

test("acesso do perfil escolhido", () => {
  const a = acessoDoPerfil(acesso, "k1");
  assert.equal(a.alunoId, "k1");
  assert.equal(a.nome, "Ana Lima");
  assert.equal(a.academiaId, "gb");
  assert.equal(acessoDoPerfil(acesso, "zz").alunoId, "a1");
  assert.equal(chaveDoPerfil("Leo@X.com"), "bjj-perfil:leo@x.com");
});

test("telas: menu de perfis na foto e troca no app", () => {
  const ini = readFileSync("js/aluno/telas/inicio.js", "utf8"), app = readFileSync("js/aluno/app.js", "utf8");
  assert.ok(ini.includes("menu-perfis") && ini.includes("Ver perfil") && ini.includes("trocarPerfil"));
  assert.ok(app.includes("perfilInicial") && app.includes("acessoDoPerfil") && app.includes("Vendo o perfil de"));
});
