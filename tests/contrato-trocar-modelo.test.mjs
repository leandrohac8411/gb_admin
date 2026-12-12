// Contrato pendente criado antes do contrato padrão: dá para trocar o modelo antes de enviar o link.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { modelosDeContrato } from "../js/logica/contrato-link.js";
import { CONTRATO_PADRAO } from "../js/logica/contrato-padrao.js";

const doc1 = { id: "doc1", nome: "Contrato de matrícula", tipo: "Contrato", texto: "x" };
const termo = { id: "doc2", nome: "Termo de imagem", tipo: "Termo", texto: "y" };

test("lista os modelos de contrato com o padrão primeiro, mesmo se a academia ainda não o tem", () => {
  assert.deepEqual(modelosDeContrato([doc1, termo]).map(m => m.id), ["contrato-padrao", "doc1"]);
  assert.deepEqual(modelosDeContrato([doc1, { ...CONTRATO_PADRAO }]).map(m => m.id), ["contrato-padrao", "doc1"]);
});

test("a folha do contrato pendente tem a escolha do modelo", () => {
  const f = readFileSync("js/telas/contrato-folha.js", "utf8");
  assert.ok(f.includes('id="ct-modelo"') && f.includes("modelosDeContrato"));
});
