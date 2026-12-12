// Ficha do aluno no celular: botões preenchem a largura (2 por linha) e a autorização do rosto fica abaixo da foto.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("CSS da ficha no celular", () => {
  const css = readFileSync("css/admin.css", "utf8");
  const i = css.indexOf("/* Ficha do aluno no celular");
  assert.ok(i > 0, "bloco da ficha no celular");
  const b = css.slice(i, css.indexOf("\n}\n", i));
  for (const s of [".ficha-topo .acoes-cab", "#cartao-rosto .rosto-linha", "#cartao-rosto .acoes", "#portal-tirar", ".ficha-topo .faixa-grande"]) assert.ok(b.includes(s), s);
  assert.match(b, /grid-template-columns:1fr 1fr/);
});
