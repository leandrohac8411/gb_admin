import { test } from "node:test";
import assert from "node:assert/strict";
import { lerAcao, voltarSeguro, destino, senhaOk } from "../js/logica/conta-acao.js";

test("lê o link do e-mail do Firebase (modo, código e para onde voltar)", () => {
  const a = lerAcao("?mode=resetPassword&oobCode=ABC&apiKey=x&continueUrl=https%3A%2F%2Faluno.bjjcore.com.br%2F&lang=pt");
  assert.deepEqual(a, { modo: "resetPassword", codigo: "ABC", voltar: "https://aluno.bjjcore.com.br/" });
  assert.equal(lerAcao("?mode=apagarTudo&oobCode=ABC").modo, "");
  assert.equal(lerAcao("?mode=verifyEmail").codigo, "");
});

test("só volta para endereços do próprio sistema", () => {
  assert.equal(voltarSeguro("https://admin.bjjcore.com.br/"), "https://admin.bjjcore.com.br/");
  assert.equal(voltarSeguro("https://bjjcore.com.br/professor"), "https://bjjcore.com.br/professor");
  assert.equal(voltarSeguro("https://admin-gbsob.vercel.app/aluno"), "https://admin-gbsob.vercel.app/aluno");
  assert.equal(voltarSeguro("http://localhost:8767/professor/"), "http://localhost:8767/professor/");
  for (const ruim of ["https://bjjcore.com.br.golpe.com/", "http://admin.bjjcore.com.br/", "javascript:alert(1)", "https://evil.com/?x=bjjcore.com.br", "", null])
    assert.equal(voltarSeguro(ruim), "", String(ruim));
});

test("o botão diz para onde vai", () => {
  assert.equal(destino("https://aluno.bjjcore.com.br/"), "Abrir o portal do aluno");
  assert.equal(destino("https://admin.bjjcore.com.br/aluno"), "Abrir o portal do aluno");
  assert.equal(destino("https://professor.bjjcore.com.br/"), "Abrir o portal do professor");
  assert.equal(destino("https://admin.bjjcore.com.br/professor/"), "Abrir o portal do professor");
  assert.equal(destino("https://admin.bjjcore.com.br/"), "Entrar no painel");
});

test("senha nova: 8 caracteres ou mais e as duas iguais", () => {
  assert.equal(senhaOk("1234567", "1234567"), "A senha precisa ter pelo menos 8 caracteres.");
  assert.equal(senhaOk("12345678", "12345679"), "As duas senhas não estão iguais.");
  assert.equal(senhaOk("12345678", "12345678"), "");
});

test("e-mail do login leva o endereço do app para o botão de volta; sem domínio autorizado, manda sem ele", async () => {
  const { comVolta } = await import("../js/logica/conta-acao.js");
  const pedidos = [];
  await comVolta(c => { pedidos.push(c); }, "https://aluno.bjjcore.com.br/");
  assert.deepEqual(pedidos, [{ url: "https://aluno.bjjcore.com.br/" }]);
  pedidos.length = 0;
  await comVolta(c => { pedidos.push(c); if (c) throw Object.assign(new Error("x"), { code: "auth/unauthorized-continue-uri" }); }, "https://x.bjjcore.com.br/");
  assert.deepEqual(pedidos, [{ url: "https://x.bjjcore.com.br/" }, undefined]);
  await assert.rejects(comVolta(() => { throw Object.assign(new Error("x"), { code: "auth/too-many-requests" }); }, "https://a.bjjcore.com.br/"), /x/);
});
