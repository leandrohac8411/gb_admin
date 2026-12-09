// Multiacademia (plano 2026-12-05, Task 4): o painel só lê e grava dentro de academias/{id}.
// A camada do Firebase não roda no Node: confere o texto (como o publicacao.test.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = f => readFileSync(new URL(`../js/nuvem/${f}`, import.meta.url), "utf8");
const DA_ACADEMIA = ["painel", "rostos", "fotos", "portal", "portalGrade", "portalAulas", "checkinsAluno", "inscricoesAluno", "resumo"];

for (const arquivo of ["painel.js", "dados.js", "portal.js"]) {
  test(`${arquivo}: nenhuma coleção da academia na raiz do banco`, () => {
    const t = ler(arquivo);
    for (const c of DA_ACADEMIA) {
      assert.doesNotMatch(t, new RegExp(`(doc|collection)\\(db, "${c}"`), `${arquivo}: "${c}" direto na raiz`);
    }
    assert.match(t, /\.\.\.caminho\(/, `${arquivo} monta os caminhos com caminho()`);
  });
}

test("portal.js: acessos continuam na raiz, lidos só da própria academia", () => {
  const t = ler("portal.js");
  assert.match(t, /collection\(db, "acessos"\)/);
  assert.match(t, /where\("academiaId", "==", academiaAtual\(\)\)/);
});

test("academias.js: membro, convite, academia e resumo", () => {
  const t = ler("academias.js");
  for (const f of ["lerMembro", "lerConvite", "aceitarConvite", "lerAcademia", "criarConvite", "apagarMembroPorEmail", "gravarResumo"]) {
    assert.match(t, new RegExp(`export (async )?(function|const) ${f}\\b`), f);
  }
  assert.match(t, /doc\(db, "membros", /);
  assert.match(t, /doc\(db, "convites", /);
});

test("painel.js: academia nova começa sem dados de exemplo", () => {
  const t = ler("painel.js");
  assert.match(t, /export async function prepararAcademiaSeVazia\(/);
  assert.doesNotMatch(t, /export async function semearSeVazio\(/);
});
