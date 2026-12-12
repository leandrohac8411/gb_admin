// Contrato formal: texto em parágrafos justificados, título centralizado e cláusulas em negrito,
// na prévia do painel, no PDF e na página de aceite do cliente.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { htmlDoContrato } from "../js/logica/contrato-formato.js";

test("linhas viram parágrafos; título, cláusulas e itens com classe; HTML escapado", () => {
  const h = htmlDoContrato("CONTRATO DE TESTE\n\nCONTRATADA: A & B <Ltda>\n\nCLÁUSULA 1 — DO OBJETO\n1.1. Texto.\n• Plano: Mensal;");
  assert.equal(h, '<h4 class="ct-titulo">CONTRATO DE TESTE</h4><p>CONTRATADA: A &amp; B &lt;Ltda&gt;</p>'
    + '<p class="ct-clausula">CLÁUSULA 1 — DO OBJETO</p><p>1.1. Texto.</p><p class="ct-item">• Plano: Mensal;</p>');
  assert.equal(htmlDoContrato(""), "");
  assert.ok(htmlDoContrato("Texto comum primeiro").startsWith("<p>Texto comum primeiro"));
});

test("CSS: parágrafos justificados no painel, no PDF e na página do cliente", () => {
  for (const f of ["css/admin.css", "css/contrato.css"]) {
    const c = readFileSync(f, "utf8");
    assert.ok(c.includes(".ct-doc p{margin:0 0 8px;text-align:justify;hyphens:auto}"), f);
    assert.ok(c.includes(".ct-doc .ct-titulo{"), f);
  }
  assert.ok(!readFileSync("css/contrato.css", "utf8").includes(".ct-texto{white-space:pre-wrap"));
});

test("telas usam o HTML formatado (sem <pre>)", () => {
  const app = readFileSync("js/contrato/app.js", "utf8"), folha = readFileSync("js/telas/contrato-folha.js", "utf8");
  assert.ok(!app.includes("<pre") && !folha.includes("<pre"));
  assert.ok(app.includes('caixa.querySelector("#ct-texto").innerHTML = htmlDoContrato(textoComImagem(link.texto, ler().imagem));'));
  assert.ok(folha.includes('<div class="ct-texto ct-doc" lang="pt-BR">${htmlDoContrato(texto)}</div>'));
  assert.ok(readFileSync("contrato/index.html", "utf8").includes("contrato.css?v=20261212a"));
});
