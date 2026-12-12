// Contratante do contrato: CPF, endereço e e-mail do responsável (plano 2026-12-11, tarefa 2).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { problemaNoContratante, problemaNoEmailResponsavel, contratanteDe } from "../js/logica/contratante.js";

const CPF = "52998224725";

test("contratante: CPF e endereço obrigatórios só no cadastro novo", () => {
  assert.equal(problemaNoContratante({ cpf: "", endereco: "" }, { novo: true }), "Informe o CPF do contratante.");
  assert.equal(problemaNoContratante({ cpf: CPF, endereco: "ab" }, { novo: true }), "Informe o endereço completo.");
  assert.equal(problemaNoContratante({ cpf: CPF, endereco: "Quadra 10, casa 5" }, { novo: true }), "");
  assert.equal(problemaNoContratante({ cpf: "", endereco: "" }, { novo: false }), "");
  assert.equal(problemaNoContratante({ cpf: "123", endereco: "" }, { novo: false }), "Confira o CPF.");
});

test("e-mail do responsável: obrigatório no cadastro novo e sempre conferido", () => {
  assert.equal(problemaNoEmailResponsavel("", { novo: true }), "Informe o e-mail do responsável: é com ele que a família entra no portal.");
  assert.equal(problemaNoEmailResponsavel("", { novo: false }), "");
  assert.equal(problemaNoEmailResponsavel("x@", { novo: false }), "Confira o e-mail do responsável.");
  assert.equal(problemaNoEmailResponsavel("ana@x.com", { novo: true }), "");
});

test("contratanteDe: kids é o responsável; adulto é o próprio aluno", () => {
  const k = contratanteDe({ categoria: "kids", nome: "João", responsavel: { nome: "Ana", cpf: CPF, endereco: "Rua 1", email: "ana@x.com", telefone: "61999999999" } });
  assert.deepEqual(k, { nome: "Ana", cpf: CPF, endereco: "Rua 1", email: "ana@x.com", telefone: "61999999999" });
  const a = contratanteDe({ categoria: "adulto", nome: "Leo", cpf: CPF, endereco: "Rua 2", emailPortal: "leo@x.com", telefone: "61" });
  assert.equal(a.email, "leo@x.com");
  assert.equal(a.nome, "Leo");
});

test("telas: cadastro e Configurações têm os campos novos", () => {
  const al = readFileSync(new URL("../js/telas/alunos.js", import.meta.url), "utf8");
  for (const s of ["f-cpf", "f-end", "f-remail", "f-rcpf", "f-rend", "problemaNoContratante", "problemaNoEmailResponsavel"]) assert.ok(al.includes(s), s);
  const ad = readFileSync(new URL("../js/telas/admin.js", import.meta.url), "utf8");
  for (const s of ["cf-cnpj", "cf-cidade", "cf-resp", "responsavelLegal", "cnpjValido"]) assert.ok(ad.includes(s), s);
});
