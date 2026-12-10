// Multiacademia (plano 2026-12-05, Task 9): painel do dono do BJJ Core.
import { test } from "node:test";
import assert from "node:assert/strict";
import { dadosIniciaisAcademia, validarNovaAcademia, linhaDaAcademia, PLANOS_BJJCORE } from "../js/logica/bjjcore.js";
import { gerarDados } from "../js/dados-ficticios.js";

const HOJE = "2026-12-05";

test("academia nova começa sem nada de exemplo, com planos, perfis e modelos", () => {
  const d = dadosIniciaisAcademia(() => gerarDados(HOJE), { nome: "Alliance Asa Sul", cidade: "Brasília - DF" });
  const comExemplo = Object.entries(d).filter(([, v]) => Array.isArray(v) && v.some(x => x?.exemplo));
  assert.deepEqual(comExemplo.map(([k]) => k), []);
  for (const vazio of ["alunos", "turmas", "professores", "checkins", "mensalidades", "eventos", "usuarios"]) assert.deepEqual(d[vazio], [], vazio);
  assert.ok(d.planos.length > 0);
  assert.ok(d.perfis.length > 0);
  assert.equal(d.config.academia.nome, "Alliance Asa Sul");
  assert.equal(d.config.academia.cidade, "Brasília - DF");
  assert.equal(d.config.academia.logo, undefined, "sem a logo da GB");
});

test("planos do BJJ Core: até 50, 100 e 150 alunos", () => {
  assert.deepEqual(PLANOS_BJJCORE.map(p => p.limiteAlunos), [50, 100, 150, 250]);
});

test("validar nova academia: nome, e-mail do dono, limite e id único", () => {
  const ok = { nome: "Alliance Asa Sul", cidade: "Brasília", emailDono: "dono@x.com", limiteAlunos: 100, valor: 249, existentes: ["gb-sobradinho"] };
  assert.equal(validarNovaAcademia(ok), "");
  assert.equal(validarNovaAcademia({ ...ok, nome: "AB" }), "Escreva o nome da academia.");
  assert.equal(validarNovaAcademia({ ...ok, emailDono: "dono" }), "Confira o e-mail do responsável.");
  assert.equal(validarNovaAcademia({ ...ok, limiteAlunos: 0 }), "O limite de alunos precisa ser um número inteiro a partir de 1.");
  assert.equal(validarNovaAcademia({ ...ok, limiteAlunos: 10.5 }), "O limite de alunos precisa ser um número inteiro a partir de 1.");
  assert.equal(validarNovaAcademia({ ...ok, nome: "GB Sobradinho" }), "Já existe uma academia com esse nome.");
});

test("linha da academia na lista: ativos do resumo e o alerta do plano", () => {
  const a = { id: "gb", nome: "GB", cidade: "Sobradinho", status: "ativa", plano: { nome: "150", limiteAlunos: 150, valor: 249 }, criadaEm: { toDate: () => new Date("2026-12-01T12:00:00Z") } };
  const l = linhaDaAcademia(a, { alunosAtivos: 135 });
  assert.equal(l.ativos, 135);
  assert.equal(l.situacao.nivel, "aviso");
  assert.equal(l.criadaEm, "2026-12-01");
  assert.equal(linhaDaAcademia(a, null).ativos, 0);
});
