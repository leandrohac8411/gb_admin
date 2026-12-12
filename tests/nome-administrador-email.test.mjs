// Saudação do topo: nunca mostra o começo do e-mail; sem nome de verdade, aparece "Administrador".
import { test } from "node:test";
import assert from "node:assert/strict";
import { nomeDoMembro } from "../js/logica/usuarios.js";

test("sem nome no membro: Administrador", () => {
  assert.equal(nomeDoMembro(null, "fulano@x.com"), "Administrador");
  assert.equal(nomeDoMembro({ nome: "" }, "fulano@x.com"), "Administrador");
});
test("nome igual ao começo do e-mail (gravado na migração): Administrador", () => {
  assert.equal(nomeDoMembro({ nome: "fulano" }, "Fulano@x.com"), "Administrador");
});
test("nome antigo Responsável: Administrador", () => {
  assert.equal(nomeDoMembro({ nome: "Responsável" }, "a@x.com"), "Administrador");
});
test("nome de verdade fica", () => {
  assert.equal(nomeDoMembro({ nome: "Maria Souza" }, "maria@x.com"), "Maria Souza");
});

import { precisaPerguntarNome, usuarioDoDono } from "../js/logica/usuarios.js";

const dono = { papel: "dono", nome: "fulano" };
test("pergunta o nome ao dono sem nome de verdade e fora de Usuários", () => {
  assert.equal(precisaPerguntarNome({ usuarios: [], email: "fulano@x.com", membro: dono }), true);
});
test("não pergunta: já está em Usuários (mesmo com e-mail em maiúscula)", () => {
  assert.equal(precisaPerguntarNome({ usuarios: [{ email: "fulano@x.com", nome: "Fulano" }], email: "Fulano@x.com", membro: dono }), false);
});
test("não pergunta: dono já tem nome de verdade", () => {
  assert.equal(precisaPerguntarNome({ usuarios: [], email: "fulano@x.com", membro: { papel: "dono", nome: "Maria" } }), false);
});
test("não pergunta: equipe, suporte do BJJ Core ou já dispensado", () => {
  assert.equal(precisaPerguntarNome({ usuarios: [], email: "f@x.com", membro: { papel: "equipe" } }), false);
  assert.equal(precisaPerguntarNome({ usuarios: [], email: "f@x.com", membro: null, suporte: true }), false);
  assert.equal(precisaPerguntarNome({ usuarios: [], email: "f@x.com", membro: dono, dispensado: true }), false);
});
test("o dono entra em Usuários como Administrador ativo", () => {
  assert.deepEqual(usuarioDoDono({ id: "u9", nome: "  Leandro  ", sexo: "M", email: "Fulano@X.com" }),
    { id: "u9", ativo: true, nome: "Leandro", email: "fulano@x.com", sexo: "M", perfilId: "admin" });
  assert.equal(usuarioDoDono({ id: "u1", nome: "Ana", sexo: "F", email: "a@x.com" }).sexo, "F");
  assert.equal(usuarioDoDono({ id: "u1", nome: "Ana", sexo: "?", email: "a@x.com" }).sexo, "M");
});

import { readFileSync } from "node:fs";
test("painel: ao abrir, pergunta o nome do dono", () => {
  const s = readFileSync("js/telas/index.js", "utf8");
  assert.ok(s.includes("perguntarNomeDoDono(store, usuario.email, membro, suporte);"));
  assert.ok(s.includes("usuarioDoDono({ id: store.novoId(\"u\")"));
});

test("redesenho ao terminar de abrir (portal e contratos) não fecha folha aberta, como a do nome", () => {
  const s = readFileSync("js/telas/index.js", "utf8");
  assert.ok(s.includes("portal.aoAbrir().then(() => { if (store.pronto && !haFolhaAberta()) desenhar(); })"));
  assert.ok(s.includes(".then(n => { if (n && store.pronto && !haFolhaAberta()) desenhar(); })"));
});
