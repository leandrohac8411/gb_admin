// Contrato: campos do modelo e o contrato padrão (plano 2026-12-11, tarefa 3).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { varsDoContrato, preencher, CAMPOS } from "../js/logica/modelos.js";
import { CONTRATO_PADRAO } from "../js/logica/contrato-padrao.js";
import { dadosIniciaisAcademia } from "../js/logica/bjjcore.js";

const d = {
  planos: [{ id: "Mensal", nome: "Mensal", valor: 220, cobranca: "cartao" }, { id: "Kids", nome: "Kids", valor: 180 }],
  config: { academia: { nome: "GB Sobradinho", cidade: "Brasília - DF", cnpj: "11222333000181", endereco: "Quadra 1", responsavelLegal: "Leandro" } },
  checkins: []
};
const kid = { id: "k1", categoria: "kids", faixa: "branca", nome: "João Silva", nascimento: "2016-03-04", desde: "2025-01-10", plano: "Kids", valor: 180, vencimentoDia: 10, autorizaImagem: false,
  responsavel: { nome: "Ana Souza", cpf: "52998224725", endereco: "Rua 1", email: "ana@x.com", telefone: "61999999999" } };
const adulto = { id: "a1", categoria: "adulto", desde: "2024-02-01", faixa: "azul", nome: "Leo Lima", plano: "Mensal", valor: 220, vencimentoDia: 5, autorizaImagem: true, cpf: "52998224725", endereco: "Rua 2", emailPortal: "leo@x.com", telefone: "61988887777" };

test("contrato de criança: contratante é o responsável", () => {
  const v = varsDoContrato(kid, d, "2026-12-11");
  assert.equal(v.contratante, "Ana Souza");
  assert.equal(v.cpf, "529.982.247-25");
  assert.equal(v.aluno, "João Silva");
  assert.equal(v.nascimento, "04/03/2016");
  assert.equal(v.imagem, "não autoriza");
  assert.equal(v.forma, "Pix, dinheiro ou cartão na hora");
  assert.equal(v.cnpj, "11.222.333/0001-81");
  assert.equal(v.cidade, "Brasília - DF");
  assert.equal(v.vencimento, "10");
});

test("contrato de adulto: o aluno é o próprio contratante", () => {
  const v = varsDoContrato(adulto, d, "2026-12-11");
  assert.equal(v.contratante, "Leo Lima");
  assert.equal(v.aluno, "o próprio CONTRATANTE");
  assert.equal(v.forma, "cartão de crédito recorrente");
  assert.equal(v.imagem, "autoriza");
  assert.equal(v.email, "leo@x.com");
});

test("dado que falta fica visível no contrato (não some em branco)", () => {
  const v = varsDoContrato({ ...adulto, cpf: undefined, endereco: "" }, { ...d, config: { academia: { nome: "X" } } }, "2026-12-11");
  const t = preencher("CPF {{cpf}} · {{endereco}} · CNPJ {{cnpj}}", v);
  assert.equal(t, "CPF {{cpf}} · {{endereco}} · CNPJ {{cnpj}}");
});

test("modelo padrão: cláusulas, aviso e colchetes que a academia completa", () => {
  const t = CONTRATO_PADRAO.texto;
  assert.equal(CONTRATO_PADRAO.id, "contrato-padrao");
  for (let i = 1; i <= 14; i++) assert.match(t, new RegExp(`CLÁUSULA ${i} –`), `cláusula ${i}`);
  assert.match(t, /Não é assessoria jurídica/);
  for (const c of ["[7]", "[15]", "[30]", "[60]", "[índice, ex.: IPCA]", "[e-mail ou WhatsApp da academia]"]) assert.ok(t.includes(c), c);
  for (const c of ["contratante", "cpf", "endereco", "aluno", "cnpj", "imagem", "forma", "cidade"]) assert.ok(t.includes(`{{${c}}}`), c);
  assert.ok(preencher(t, {}).includes("{{cpf}}"));
  for (const c of ["contratante", "cpf", "endereco", "email", "aluno", "nascimento", "vencimento", "forma", "imagem", "cnpj", "enderecoAcademia", "responsavelAcademia", "cidade"]) assert.ok(CAMPOS.includes(c), c);
});

test("academia nova já vem com o contrato padrão; a tela oferece adicionar", () => {
  const ini = dadosIniciaisAcademia(() => ({ modelosDoc: [], config: {} }), { nome: "Nova", cidade: "X" });
  assert.ok(ini.modelosDoc.some(m => m.id === "contrato-padrao"));
  const ad = readFileSync(new URL("../js/telas/admin.js", import.meta.url), "utf8");
  assert.ok(ad.includes("Adicionar contrato padrão"));
  const op = readFileSync(new URL("../js/telas/contrato-folha.js", import.meta.url), "utf8");
  assert.ok(op.includes("varsDoModelo"));
});
