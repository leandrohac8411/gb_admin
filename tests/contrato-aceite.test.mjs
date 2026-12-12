// Página /contrato/: situação do link, quando o botão libera e o rodapé do aceite (plano 2026-12-11, tarefa 6).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { situacaoDoLink, podeAceitar, rodapeAceite, tokenDaUrl } from "../js/logica/contrato-aceite.js";

test("situação do link", () => {
  assert.equal(situacaoDoLink(null, 0), "inexistente");
  assert.equal(situacaoDoLink({ status: "pendente", expiraEmMs: 10 }, 11), "vencido");
  assert.equal(situacaoDoLink({ status: "pendente", expiraEmMs: 10 }, 9), "pendente");
  assert.equal(situacaoDoLink({ status: "assinado", expiraEmMs: 10 }, 11), "assinado");
});

test("aceitar só com a caixa marcada, a escolha da imagem e o nome completo", () => {
  assert.equal(podeAceitar({ marcado: true, nome: "Leandro", imagem: "autoriza" }), false);
  assert.equal(podeAceitar({ marcado: true, nome: "Leandro Henrique", imagem: "nao" }), true);
  assert.equal(podeAceitar({ marcado: false, nome: "Leandro Henrique", imagem: "nao" }), false);
  assert.equal(podeAceitar({ marcado: true, nome: "Leandro Henrique", imagem: "" }), false);
  assert.equal(podeAceitar({ marcado: true, nome: "  L  H  ", imagem: "nao" }), false);
});

test("rodapé do aceite no horário de Brasília", () => {
  const r = rodapeAceite({ nome: "Ana Souza", em: "2026-12-11T17:32:00Z", ip: "1.2.3.4" });
  assert.equal(r, "Aceito eletronicamente por Ana Souza em 11/12/2026 às 14:32 · IP 1.2.3.4");
});

test("token vem do # e precisa ter 32 letras", () => {
  assert.equal(tokenDaUrl("#" + "a".repeat(32)), "a".repeat(32));
  assert.equal(tokenDaUrl("#abc"), "");
  assert.equal(tokenDaUrl(""), "");
});

test("página: usa o visual da /conta e o script dela", () => {
  const h = readFileSync("contrato/index.html", "utf8");
  assert.ok(h.includes("../js/contrato/app.js") && h.includes("../css/conta.css") && h.includes("../css/contrato.css"));
  assert.ok(h.includes('name="robots" content="noindex"'));
  const app = readFileSync("js/contrato/app.js", "utf8");
  assert.ok(app.includes("/api/carimbo.php") && app.includes("window.print"));
});
