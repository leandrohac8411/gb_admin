import { test } from "node:test";
import assert from "node:assert/strict";
import { desenharMenu } from "../js/menu.js";

test("menu mostra o botão de dados de exemplo quando há rótulo", () => {
  assert.match(desenharMenu("dashboard", {}, { restaurar: "Apagar dados de exemplo" }), /id="restaurar"/);
});

test("menu sem rótulo (não há mais dados de exemplo) não mostra o botão", () => {
  assert.doesNotMatch(desenharMenu("dashboard", {}, { restaurar: "" }), /id="restaurar"/);
});

// Multiacademia (plano 2026-12-05, Task 6): a equipe só vê no menu as telas do perfil dela.
import { desenharMenu as menuComPermissao } from "../js/menu.js";
test("menu esconde as telas que o perfil não vê (e o grupo que ficar vazio)", () => {
  const h = menuComPermissao("dashboard", { nome: "Ana" }, { permitidas: new Set(["dashboard", "alunos"]), papel: "Professor" });
  assert.match(h, /href="#dashboard"/);
  assert.match(h, /href="#alunos"/);
  assert.doesNotMatch(h, /href="#financeiro"/);
  assert.doesNotMatch(h, /data-grupo="Operação"/);
  assert.match(h, /<small>Professor<\/small>/);
  // Sem restrição (dono): tudo aparece, como hoje.
  assert.match(menuComPermissao("dashboard", { nome: "Leo" }), /href="#financeiro"/);
});

test("menu: botão 'Admin BJJ Core' só para o superadmin (no lugar da faixa do topo)", () => {
  assert.match(desenharMenu("dashboard", {}, { adminBjjcore: true }), /id="admin-bjjcore"[^>]*>.*Admin BJJ Core/s);
  assert.doesNotMatch(desenharMenu("dashboard", {}, {}), /admin-bjjcore/);
});

test("menu: Escala dos professores em Gestão acadêmica (portal do professor)", () => {
  assert.match(desenharMenu("dashboard", {}, {}), /href="#escala"/);
});
