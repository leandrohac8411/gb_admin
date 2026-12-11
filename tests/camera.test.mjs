// Foto do rosto pela webcam do computador: botão "Usar câmera" ao lado de "Escolher foto".
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { temCamera, botaoCamera } from "../js/ui/camera.js";

test("só oferece a câmera quando o navegador sabe abrir uma", () => {
  assert.equal(temCamera({ mediaDevices: { getUserMedia() {} } }), true);
  assert.equal(temCamera({ mediaDevices: {} }), false);
  assert.equal(temCamera({}), false);
  assert.equal(temCamera(undefined), false);
});

test("botão aponta para o campo de arquivo que recebe a foto", () => {
  const nav = { mediaDevices: { getUserMedia() {} } };
  assert.equal(botaoCamera("f-foto", nav), '<button type="button" class="btn sec peq" data-camera="f-foto">Usar câmera</button>');
  assert.equal(botaoCamera("f-foto", {}), "");
});

test("os três lugares do rosto têm o botão e ligam a câmera", () => {
  for (const [arq, id] of [["js/telas/alunos.js", "f-foto"], ["js/telas/rosto.js", "rosto-arq"], ["js/telas/gestao.js", "pr-foto"]]) {
    const s = readFileSync(arq, "utf8");
    assert.ok(s.includes(`botaoCamera("${id}")`), `${arq}: botão`);
    assert.match(s, /ligarCameras\(/, `${arq}: liga`);
  }
});

test("a janela desliga a webcam ao fechar, por qualquer caminho", () => {
  const s = readFileSync("js/ui/camera.js", "utf8");
  assert.match(s, /getTracks\(\)\.forEach\(t => t\.stop\(\)\)/);
  assert.match(s, /abrirFolha\([\s\S]*, \(\) => \{ desligar\(\); resolve\(null\); \}\)/, "tocar fora também desliga");
});
