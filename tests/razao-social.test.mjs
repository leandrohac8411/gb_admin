// Razão social da academia: pedida em Configurações e usada no contrato (CONTRATADA), com o nome
// fantasia ao lado. Sem ela o contrato avisa o que falta. Modelos v1/v2 não editados viram v3.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { varsDoContrato, preencher, CAMPOS } from "../js/logica/modelos.js";
import { CONTRATO_PADRAO, atualizarContratoPadrao, camposQueFaltam } from "../js/logica/contrato-padrao.js";

const d = { config: { academia: { nome: "GB Exemplo", razaoSocial: "Exemplo Artes Marciais Ltda", cnpj: "11222333000181" } }, planos: [], mensalidades: [] };
const aluno = { id: "a", nome: "Ana", categoria: "adulto", desde: "2026-12-01" };

test("contrato: CONTRATADA é a razão social, com o nome fantasia", () => {
  const v = varsDoContrato(aluno, d, "2026-12-12");
  assert.equal(v.razaoSocial, "Exemplo Artes Marciais Ltda");
  assert.ok(CAMPOS.includes("razaoSocial"));
  const t = preencher(CONTRATO_PADRAO.texto, v);
  assert.ok(t.includes("CONTRATADA: Exemplo Artes Marciais Ltda, nome fantasia GB Exemplo, inscrita no CNPJ"));
  assert.equal(CONTRATO_PADRAO.versao, 3);
});

test("sem razão social: aparece no que falta", () => {
  const sem = { ...d, config: { academia: { ...d.config.academia, razaoSocial: "" } } };
  const t = preencher(CONTRATO_PADRAO.texto, varsDoContrato(aluno, sem, "2026-12-12"));
  assert.ok(camposQueFaltam(t).includes("Razão social da academia (Configurações)"));
});

const textoDe = rev => {
  const src = execSync(`git show ${rev}:js/logica/contrato-padrao.js`, { encoding: "utf8" });
  return import("data:text/javascript;base64," + Buffer.from(src).toString("base64")).then(m => m.CONTRATO_PADRAO);
};
test("modelo salvo na v1 ou na v2 sem edição vira v3; editado fica", async () => {
  for (const rev of ["d646c51", "dd9ba3d"]) {
    const velho = await textoDe(rev);
    const lista = [{ ...velho }];
    assert.equal(atualizarContratoPadrao(lista), true, rev);
    assert.equal(lista[0].texto, CONTRATO_PADRAO.texto);
    assert.equal(lista[0].versao, 3);
    const editado = [{ ...velho, texto: velho.texto + "!" }];
    assert.equal(atualizarContratoPadrao(editado), false, rev);
  }
});

test("Configurações: campo razão social salvo na academia", () => {
  const ad = readFileSync("js/telas/admin.js", "utf8");
  assert.ok(ad.includes('<label for="cf-razao">Razão social <small class="muted">(contrato)</small></label><input class="input" id="cf-razao"'));
  assert.ok(ad.includes('razaoSocial: v("#cf-razao")'));
});
