// Gerar o link do contrato: quando o banco recusa (regras não publicadas), o aviso diz isso em vez de "Confira a internet".
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("aviso de recusa do banco ao gerar o link", () => {
  const s = readFileSync("js/telas/contrato-folha.js", "utf8");
  assert.ok(s.includes('toast(err?.code === "permission-denied" ? "O banco recusou o link: publique as regras do Firebase (firebase deploy --only firestore:rules)." : "Não deu para gerar o link agora. Confira a internet.")'));
});

test("link pronto: a tela é redesenhada antes de abrir a folha do link (senão ela fecha na hora)", () => {
  const s = readFileSync("js/telas/contrato-folha.js", "utf8");
  assert.ok(s.includes("try { fechar(); await enviar(store, ct, aluno, modelo, pronto); }"));
  assert.ok(s.includes("async function enviar(store, ct, aluno, modelo, pronto = () => {}) {"));
  const corpo = s.slice(s.indexOf("async function enviar("));
  assert.ok(corpo.indexOf("pronto();") > 0 && corpo.indexOf("pronto();") < corpo.indexOf("abrirFolha("));
});
