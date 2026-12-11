// Aluno novo (adulto): e-mail obrigatório, porque é o login dele no portal; o portal só abre com esse e-mail.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { problemaNoEmail } from "../js/logica/portal.js";

test("cadastro novo sem e-mail: pede o e-mail", () => {
  assert.equal(problemaNoEmail("", null, [], { obrigatorio: true }), "Informe o e-mail do aluno: é com ele que o aluno entra no portal.");
  assert.equal(problemaNoEmail("   ", null, [], { obrigatorio: true }), "Informe o e-mail do aluno: é com ele que o aluno entra no portal.");
});
test("edição de aluno antigo sem e-mail continua podendo salvar", () => {
  assert.equal(problemaNoEmail("", "a1", []), "");
});
test("e-mail errado ou de outro aluno: mesma mensagem de antes", () => {
  assert.equal(problemaNoEmail("x@", null, [], { obrigatorio: true }), "Confira o e-mail.");
  assert.equal(problemaNoEmail("a@b.com", null, [{ id: "a2", emailPortal: "a@b.com" }], { obrigatorio: true }), "Esse e-mail já é de outro aluno.");
});
test("tela de cadastro: obrigatório só no aluno novo adulto", () => {
  const s = readFileSync("js/telas/alunos.js", "utf8");
  assert.ok(s.includes("problemaNoEmail(f.email, aluno?.id || null, store.dados.alunos, { obrigatorio: novo })"));
  assert.ok(s.includes('placeholder="${novo ? "Obrigatório" : "Opcional"}"'));
});
test("portal do aluno com outro e-mail: diz para usar o mesmo do cadastro", () => {
  assert.match(readFileSync("js/aluno/entrar.js", "utf8"), /naoLiberado: "Entre com o mesmo e-mail que você deu no cadastro da academia\. Se não lembra qual foi, fale com a recepção\."/);
});
