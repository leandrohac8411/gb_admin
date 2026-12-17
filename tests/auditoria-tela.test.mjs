// Tela Auditoria: só o dono; três abas; ninguém pode receber a tela por perfil.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MODULOS } from "../js/dados-extras.js";
import { linhasDoMovimento } from "../js/telas/auditoria.js";

test("menu tem Auditoria, mas ela não é módulo de perfil", () => {
  assert.match(readFileSync("js/menu.js", "utf8"), /item\("auditoria", "Auditoria"\)/);
  assert.ok(!MODULOS.some(([id]) => id === "auditoria"));
  assert.match(readFileSync("js/telas/index.js", "utf8"), /auditoria,/);
});

test("tela recusa quem não é dono e tem as três abas", () => {
  const t = readFileSync("js/telas/auditoria.js", "utf8");
  assert.match(t, /Só o dono do BJJ Core vê a auditoria\./);
  for (const aba of ["Movimento", "Equipe e professores", "Alunos"]) assert.ok(t.includes(`"${aba}"`), aba);
});

test("movimento: filtra por tipo e período e escreve em frases", () => {
  const agora = Date.parse("2026-12-16T15:00:00-03:00"), dia = 864e5;
  const ev = [
    { id: "1", nome: "Stephany Souza", app: "painel", tipo: "editou", em: agora - 3600e3, itens: [{ tipo: "excluiu", colecao: "alunos", id: "a1", rotulo: "João Silva", copia: { nome: "João Silva" } }] },
    { id: "2", nome: "Fernando Correa", app: "professor", tipo: "entrou", em: agora - 3 * dia },
    { id: "3", nome: "Fernando Correa", app: "professor", tipo: "acao", acao: "chamada", em: agora - 20 * dia }
  ];
  assert.equal(linhasDoMovimento(ev, { tipo: "tudo", periodo: "30", pessoa: "" }, agora).length, 3);
  assert.equal(linhasDoMovimento(ev, { tipo: "tudo", periodo: "7", pessoa: "" }, agora).length, 2);
  const exc = linhasDoMovimento(ev, { tipo: "exclusoes", periodo: "30", pessoa: "" }, agora);
  assert.equal(exc.length, 1);
  assert.match(exc[0].texto, /Stephany excluiu o aluno João Silva/);
  assert.equal(linhasDoMovimento(ev, { tipo: "entradas", periodo: "30", pessoa: "" }, agora).length, 1);
  assert.equal(linhasDoMovimento(ev, { tipo: "portais", periodo: "30", pessoa: "" }, agora).length, 2);
});

test("menu: auditoria só para o dono do BJJ Core; atalho no Painel do dono", () => {
  const idx = readFileSync("js/telas/index.js", "utf8");
  assert.match(idx, /permitidas: superadmin \? permitidas : semAuditoria\(permitidas\)/);
  assert.match(idx, /entrarSuporte: \(id, rota = ""\) => irPara\(`suporte:\$\{id\}`, rota\)/);
  const bc = readFileSync("js/telas/bjjcore.js", "utf8");
  assert.match(bc, /data-auditoria="\$\{esc\(l\.id\)\}"/);
  assert.match(bc, /entrarSuporte\(b\.dataset\.auditoria, "auditoria"\)/);
  assert.match(readFileSync("js/telas/auditoria.js", "utf8"), /const dono = store\.superadmin \|\| store\.modo === "demo" \|\| !!ctx\.auditoria;/);
});
