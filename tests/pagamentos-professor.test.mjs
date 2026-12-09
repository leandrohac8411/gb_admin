import { test } from "node:test";
import assert from "node:assert/strict";
import { pagamentosDoProfessor } from "../js/logica/fechamento.js";
import { espelhoProfessor } from "../js/logica/portal-equipe.js";

const HOJE = "2026-12-08"; // terça
const dados = () => ({
  professores: [{ id: "p1", nome: "Rafael", valorAula: 50, programas: ["GB1"] }, { id: "p2", nome: "Camila", valorAula: 80, programas: ["GB1"] }],
  turmas: [{ id: "t1", diaSemana: 2, horario: "19:00", programa: "GB1", categoria: "adulto", professorId: "p1" }],
  alunos: [], convidados: [],
  checkins: [
    { alunoId: "a1", turmaId: "t1", data: "2026-12-01" }, { alunoId: "a2", turmaId: "t1", data: "2026-12-01" },
    { alunoId: "a1", turmaId: "t1", data: "2026-12-08" },
    { alunoId: "a1", turmaId: "t1", data: "2026-11-03" }, { alunoId: "a1", turmaId: "t1", data: "2026-11-10" }],
  aulasDadas: [{ id: "t1_2026-12-08", turmaId: "t1", data: "2026-12-08", professorId: "p2" }],
  despesas: [{ id: "d1", fechamento: "2026-11", professorId: "p1", valor: 100, pago: true, data: "2026-11-30" },
    { id: "d2", fechamento: "2026-11", professorId: "p2", valor: 999, pago: false, data: "2026-11-30" }]
});

test("pagamentos: o mês atual conta as aulas dadas até hoje e prevê as que faltam", () => {
  const [dez] = pagamentosDoProfessor(dados(), "p1", HOJE);
  assert.equal(dez.comp, "2026-12");
  assert.deepEqual(dez.aulas.map(a => [a.data, a.alunos]), [["2026-12-01", 2]]); // 08/12 foi da Camila
  assert.equal(dez.total, 50);
  assert.equal(dez.restantes, 3); // 15, 22 e 29/12
  assert.equal(dez.previsto, 200);
  assert.equal(dez.fechado, false);
});

test("pagamentos: mês fechado usa o valor lançado e diz se foi pago", () => {
  const nov = pagamentosDoProfessor(dados(), "p1", HOJE)[1];
  assert.equal(nov.comp, "2026-11");
  assert.equal(nov.aulas.length, 2);
  assert.deepEqual([nov.fechado, nov.total, nov.pago, nov.restantes], [true, 100, true, 0]);
});

test("pagamentos: só os meses dele, sem nada dos outros professores", () => {
  const l = pagamentosDoProfessor(dados(), "p1", HOJE);
  assert.equal(l.length, 6);
  assert.ok(!JSON.stringify(l).includes("999"));
  assert.ok(!JSON.stringify(l).includes("Camila"));
});

test("pagamentos: vão no espelho do professor", () => {
  const d = dados();
  assert.equal(espelhoProfessor(d, d.professores[0], HOJE).pagamentos[0].total, 50);
});
