// Contrato padrão v2 (texto do BJJ Core): campos preenchidos, cópia antiga não editada trocada sozinha,
// e aviso do que falta antes de enviar.
import { test } from "node:test";
import assert from "node:assert/strict";
import { varsDoContrato, preencher } from "../js/logica/modelos.js";
import { CONTRATO_PADRAO, atualizarContratoPadrao, camposQueFaltam } from "../js/logica/contrato-padrao.js";

const HOJE = "2026-12-12";
const base = () => ({
  config: { vencimentoPadrao: 10, academia: { nome: "GB Exemplo", razaoSocial: "Exemplo Artes Marciais Ltda", cnpj: "11222333000181", endereco: "Quadra 1, Sobradinho/DF", responsavelLegal: "Fulano de Tal", cidade: "Brasília - DF", telefone: "(61) 3333-0000", email: "contato@exemplo.com" } },
  planos: [{ id: "Mensal", nome: "Mensal", meses: 1, valor: 280 }, { id: "Tri", nome: "Trimestral", meses: 3, valor: 750 }],
  mensalidades: []
});
const adulto = { id: "a1", nome: "Ana Souza", categoria: "adulto", plano: "Mensal", valor: 280, desde: "2026-12-01", nascimento: "1990-05-02", vencimentoDia: 10,
  cpf: "52998224725", endereco: "Rua X, 1", emailPortal: "ana@exemplo.com", telefone: "61999990000" };

test("campos novos do contrato", () => {
  const v = varsDoContrato(adulto, base(), HOJE);
  assert.equal(v.aluno, "Ana Souza (o próprio CONTRATANTE)");
  assert.equal(v.inicio, "01/12/2026");
  assert.equal(v.vigencia, "por prazo indeterminado (plano mensal)");
  assert.equal(v.periodo, "mês");
  assert.equal(v.frequencia, "livre, nas turmas da grade compatíveis com o plano");
  assert.equal(v.taxaMatricula, "não cobrada");
  assert.equal(v.renovacao, "não se aplica (plano mensal por prazo indeterminado)");
  assert.equal(v.contatoAcademia, "(61) 3333-0000 · contato@exemplo.com");
});

test("plano de 3 meses: vigência, período e renovação; taxa de matrícula pelo lançamento", () => {
  const d = base(); d.mensalidades.push({ id: "t", alunoId: "a1", tipo: "matricula", valor: 150 });
  const v = varsDoContrato({ ...adulto, plano: "Tri", valor: 750 }, d, HOJE);
  assert.equal(v.vigencia, "3 meses");
  assert.equal(v.periodo, "trimestre");
  assert.equal(v.renovacao, "não");
  assert.match(v.taxaMatricula, /^R\$\s?150,00$/);
});

test("contrato novo preenchido por completo não deixa {{campo}} nem [ ] para trás", () => {
  const t = preencher(CONTRATO_PADRAO.texto, varsDoContrato(adulto, base(), HOJE));
  assert.ok(!/\{\{\w+\}\}/.test(t), t.match(/\{\{\w+\}\}/g));
  assert.ok(!/\[[^\]]*\]/.test(t), t.match(/\[[^\]]*\]/g));
  assert.ok(t.includes("CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE ENSINO E PRÁTICA DE JIU-JITSU"));
  assert.ok(t.includes("Documento formalizado por meio do BJJ Core."));
  assert.equal(CONTRATO_PADRAO.versao, 3);
});

test("o que falta: lista com onde preencher", () => {
  const d = base(); d.config.academia.cnpj = ""; d.config.academia.cidade = "";
  const t = preencher(CONTRATO_PADRAO.texto, varsDoContrato({ ...adulto, cpf: "" }, d, HOJE));
  assert.deepEqual(camposQueFaltam(t), ["CNPJ da academia (Configurações)", "CPF de quem contrata (ficha do aluno)", "Cidade da academia (Configurações)"]);
  assert.deepEqual(camposQueFaltam("tudo certo"), []);
});

test("cópia antiga do contrato padrão: troca se não foi editada; editada fica", () => {
  const antigo = { id: "contrato-padrao", nome: "Contrato antigo", tipo: "Contrato", texto: TEXTO_V1 };
  const lista = [antigo];
  assert.equal(atualizarContratoPadrao(lista), true);
  assert.equal(lista[0].texto, CONTRATO_PADRAO.texto);
  assert.equal(lista[0].versao, 3);
  const editado = [{ ...antigo, texto: TEXTO_V1 + " (mudei)" }];
  assert.equal(atualizarContratoPadrao(editado), false);
  assert.ok(editado[0].texto.endsWith("(mudei)"));
  assert.equal(atualizarContratoPadrao([]), false);
});

// Texto do contrato padrão v1, guardado do git para o teste.
import { execSync } from "node:child_process";
const v1 = execSync("git show d646c51:js/logica/contrato-padrao.js", { encoding: "utf8" });
const TEXTO_V1 = (await import("data:text/javascript;base64," + Buffer.from(v1).toString("base64"))).CONTRATO_PADRAO.texto;

import { readFileSync } from "node:fs";
test("folha do contrato: atualiza o modelo antigo, mostra o que falta e não envia incompleto", () => {
  const f = readFileSync("js/telas/contrato-folha.js", "utf8");
  assert.ok(f.includes('if (store.modo === "painel" && atualizarContratoPadrao(d.modelosDoc)) store.salvar({ sistema: true });'));
  assert.ok(f.includes('const faltam = assinado ? [] : camposQueFaltam(texto);'));
  assert.ok(f.includes('<div class="ct-faltam"'));
  assert.ok(f.includes('if (faltam.length) { toast(`Complete antes de enviar: ${faltam[0]}`); return; }'));
  const ad = readFileSync("js/telas/admin.js", "utf8");
  assert.ok(ad.includes('if (tipo.colecao === "modelosDoc" && atualizarContratoPadrao(d.modelosDoc)) store.salvar({ sistema: true });'));
});
