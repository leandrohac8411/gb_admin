// Multiacademia (plano 2026-12-05, Task 7): o limite de alunos do plano nas telas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { limiteDoStore } from "../js/logica/academia.js";

const aluno = (status, categoria = "adulto") => ({ status, categoria });

test("limite do store: só no painel com plano; conta adultos e kids ativos juntos", () => {
  const store = { modo: "painel", academia: { plano: { limiteAlunos: 3 } }, dados: { alunos: [aluno("ativo"), aluno("ativo", "kids"), aluno("trancado")] } };
  // 2 de 3 (66%): ainda sem aviso (o aviso começa em 90%).
  assert.deepEqual(limiteDoStore(store), { ativos: 2, limite: 3, nivel: "ok", restantes: 1, texto: "" });
  store.dados.alunos.push(aluno("ativo"));
  assert.equal(limiteDoStore(store).nivel, "cheio");
  // Demonstração ou academia sem plano: sem limite.
  assert.equal(limiteDoStore({ ...store, modo: "demo" }), null);
  assert.equal(limiteDoStore({ ...store, academia: { plano: null } }), null);
});

test("cadastro de aluno novo confere o limite antes de abrir o formulário", () => {
  const t = readFileSync(new URL("../js/telas/alunos.js", import.meta.url), "utf8");
  const i = t.indexOf("export function abrirFormAluno(");
  assert.match(t.slice(i, i + 1200), /limiteDoStore\(store\)/);
});

test("aviso do plano no Dashboard", () => {
  assert.match(readFileSync(new URL("../js/telas/dashboard.js", import.meta.url), "utf8"), /limiteDoStore\(/);
});

test("o painel grava o resumo (alunos ativos) para o dono do BJJ Core", () => {
  assert.match(readFileSync(new URL("../js/telas/index.js", import.meta.url), "utf8"), /gravarResumo\(/);
});
