import { test } from "node:test";
import assert from "node:assert/strict";
import { pessoa, marcaAluno } from "../js/telas/comum.js";

test("aluno real não leva etiqueta nenhuma", () => {
  assert.equal(marcaAluno({ nome: "Lucas Santana", real: true }), "");
  assert.doesNotMatch(pessoa({ nome: "Lucas Santana", real: true }), /Real|etq-/);
});

test("aluno de exemplo leva a marca discreta 'exemplo'", () => {
  assert.match(marcaAluno({ nome: "Fulano", exemplo: true }), /class="etq-exemplo"[^>]*>exemplo</);
  assert.match(pessoa({ nome: "Fulano", exemplo: true }), /etq-exemplo/);
});

// Multiacademia (plano 2026-12-05, Task 5): sem academia lembrada no aparelho, o login mostra a marca BJJ Core.
import { academiaLembrada as lembrada, MARCA_BJJCORE } from "../js/ui/logo.js";
test("login sem academia lembrada: marca BJJ Core", () => {
  assert.deepEqual(MARCA_BJJCORE, { logo: "img/bjjcore.svg", nome: "BJJ Core" });
  const r = lembrada();
  assert.equal(r.nome, "BJJ Core");
  assert.match(r.logo, /bjjcore\.svg$/);
  assert.match(lembrada("../img/bjjcore.svg").logo, /^\.\.\/img\/bjjcore\.svg$/);
});
