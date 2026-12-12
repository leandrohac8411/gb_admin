// Gerar o link do contrato: quando o banco recusa (regras não publicadas), o aviso diz isso em vez de "Confira a internet".
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("aviso de recusa do banco ao gerar o link", () => {
  const s = readFileSync("js/telas/contrato-folha.js", "utf8");
  assert.ok(s.includes('toast(err?.code === "permission-denied" ? "O banco recusou o link: publique as regras do Firebase (firebase deploy --only firestore:rules)." : "Não deu para gerar o link agora. Confira a internet.")'));
});
