// Várias academias (11/12/2026): a tela de entrada é sempre do BJJ Core (antes mostrava a última academia
// que entrou no aparelho); depois de entrar, aparece a logo e o nome da academia de quem entrou.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cabecalho, definirAcademiaDoCabecalho } from "../js/telas/comum.js";

test("entrada do painel, do aluno e do professor: só a marca BJJ Core, nunca a academia lembrada", () => {
  for (const arq of ["js/telas/login.js", "js/aluno/entrar.js"]) {
    const s = readFileSync(arq, "utf8");
    assert.ok(!s.includes("academiaLembrada"), arq);
    assert.ok(s.includes("MARCA_BJJCORE"), arq);
  }
});

test("cabeçalho das telas do painel traz o nome da academia de quem entrou", () => {
  definirAcademiaDoCabecalho("Alliance Asa Sul");
  assert.match(cabecalho("Alunos"), /<span class="k">Alliance Asa Sul<\/span>/);
  assert.match(cabecalho("Início", "", "", "Bem-vindo"), /<span class="k boas">Bem-vindo<\/span>/);
  definirAcademiaDoCabecalho("");
  assert.match(cabecalho("Alunos"), /<span class="k">BJJ Core<\/span>/);
});

test("nada de GB Sobradinho fixo nas telas e páginas (vem da academia)", () => {
  for (const arq of ["index.html", "aluno/index.html", "professor/index.html", "js/telas/comum.js", "js/telas/embreve.js", "js/aluno/telas/inicio.js", "js/aluno/telas/perfil.js"])
    assert.ok(!readFileSync(arq, "utf8").includes("GB Sobradinho"), arq);
  assert.ok(!readFileSync("index.html", "utf8").includes("gb-redondo.png"), "logo do topo começa com a do BJJ Core");
});
