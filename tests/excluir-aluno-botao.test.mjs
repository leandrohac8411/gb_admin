// Ficha: "Excluir aluno" fica separado dos botões do rosto, em vermelho, para não ser clicado por engano.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("excluir aluno fica numa área separada e em vermelho", () => {
  const s = readFileSync("js/telas/rosto.js", "utf8");
  const acoes = s.slice(s.indexOf('<div class="acoes"'), s.indexOf("</div>", s.indexOf('<div class="acoes"')));
  assert.ok(!acoes.includes("aluno-excluir"), "não fica junto dos botões do rosto");
  assert.match(s, /<div class="zona-perigo">[\s\S]*class="btn perigo peq" id="aluno-excluir"/);
  const css = readFileSync("css/admin.css", "utf8");
  assert.match(css, /\.btn\.perigo\{/);
  assert.match(css, /\.zona-perigo\{/);
});
