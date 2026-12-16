// QR code do Pix: conferido contra a biblioteca de referência (qrcode do Python) em 48 casos; aqui fica a estrutura.
import { test } from "node:test";
import assert from "node:assert/strict";
import { matrizQR, svgQR } from "../js/logica/qrcode.js";
import { brCodePix, pixDaMensalidade } from "../js/logica/portal-financeiro.js";

const codigo = brCodePix({ chave: "49822720000121", nome: "GB SOBRADINHO", cidade: "Brasilia", valor: 280, txid: "2026-11Ana" });

test("QR: tamanho pela versão, localizadores nos três cantos, sempre igual para o mesmo texto", () => {
  const m = matrizQR(codigo), t = m.length;
  assert.equal((t - 17) % 4, 0);
  assert.ok(t >= 41 && t <= 61, `versão razoável para Pix (tamanho ${t})`);
  const localizador = (x0, y0) => [0, 1, 2, 3, 4, 5, 6].every(i => m[y0][x0 + i] && m[y0 + 6][x0 + i] && m[y0 + i][x0] && m[y0 + i][x0 + 6]);
  assert.ok(localizador(0, 0) && localizador(t - 7, 0) && localizador(0, t - 7));
  assert.deepEqual(matrizQR(codigo), m);
  assert.match(svgQR(codigo), /^<svg class="qr" viewBox="0 0 \d+ \d+"/);
});

test("Pix da mensalidade: mesmo código no portal e no painel; sem chave, nada", () => {
  const pix = { chave: "49822720000121", nome: "GB SOBRADINHO", cidade: "Brasilia" };
  assert.equal(pixDaMensalidade(pix, { competencia: "2026-11", valor: 280 }, "Ana"), codigo);
  assert.equal(pixDaMensalidade(null, { competencia: "2026-11", valor: 280 }, "Ana"), "");
});

test("balcão em um toque: formas Pix, Crédito, Débito e Dinheiro; desfazer só no mesmo dia", async () => {
  const { readFileSync } = await import("node:fs");
  const f = readFileSync("js/telas/financeiro.js", "utf8");
  assert.match(f, /FORMAS_BALCAO = \["Pix", "Crédito", "Débito", "Dinheiro"\]/);
  assert.match(f, /Object\.assign\(m, \{ pagoEm: hoje, forma: b\.dataset\.receber \}\)/);
  assert.match(f, /m\.pagoEm === hoje \? '<button class="btn ghost" id="mf-desfazer">/);
});
