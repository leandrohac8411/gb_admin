import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const regras = readFileSync("firestore.rules", "utf8");
const bloco = (regras.match(/match \/academias\/\{a\}\/auditoria\/\{id\} \{[\s\S]*?\n    \}/) || [""])[0];

test("auditoria: só o dono lê, ninguém altera", () => {
  assert.ok(bloco, "bloco da auditoria");
  assert.match(bloco, /allow read: if dono\(a\) \|\| superadmin\(\);/);
  assert.match(bloco, /allow update: if false;/);
});

test("auditoria: dono apaga só depois de 180 dias", () => {
  assert.match(bloco, /allow delete: if \(dono\(a\) \|\| superadmin\(\)\) && resource\.data\.em < request\.time - duration\.value\(180, 'd'\);/);
});

test("auditoria: cada um grava só em nome próprio, com hora do servidor", () => {
  assert.match(bloco, /allow create: if \(membro\(a\) \|\| superadmin\(\) \|\| professorDa\(a\) \|\| alunoDa\(a\)\) && auditoriaOk\(request\.resource\.data\);/);
  const f = (regras.match(/function auditoriaOk\(d\) \{[\s\S]*?\n    \}/) || [""])[0];
  assert.match(f, /d\.uid == request\.auth\.uid/);
  assert.match(f, /d\.em == request\.time/);
  assert.match(f, /d\.app in \['painel', 'professor', 'aluno'\]/);
  assert.match(f, /d\.tipo in \['entrou', 'editou', 'acao'\]/);
  assert.match(f, /d\.keys\(\)\.hasOnly\(\['em', 'uid', 'nome', 'papel', 'perfil', 'app', 'tipo', 'acao', 'alvo', 'itens', 'pessoaId'\]\)/);
  assert.match(f, /!\('itens' in d\) \|\| \(d\.itens is list && d\.itens\.size\(\) <= 20\)/);
});
