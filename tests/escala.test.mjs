import { test } from "node:test";
import assert from "node:assert/strict";
import { programasDaTurma, habilitado, professoresHabilitados, donoDaAula, aulasDoPeriodo, definirProfessorDaAula } from "../js/logica/escala.js";

// Dezembro/2026: 01 é terça. t1 = terça 19h GB1 (p1), t2 = quinta 7h GB1+GB2 (p2), t3 = sábado Kids (p3).
const base = () => ({
  professores: [{ id: "p1", nome: "Rafael", programas: ["GB1", "GB2"] }, { id: "p2", nome: "Camila", programas: ["GB1", "GB2", "Kids"] }, { id: "p3", nome: "Bruno", programas: ["Kids"] }, { id: "p4", nome: "Antigo" }],
  turmas: [{ id: "t1", diaSemana: 2, horario: "19:00", programa: "GB1", professorId: "p1" },
    { id: "t2", diaSemana: 4, horario: "07:00", programa: "GB1+GB2", professorId: "p2" },
    { id: "t3", diaSemana: 6, horario: "10:00", programa: "Kids", categoria: "kids", professorId: "p3" }],
  aulasDadas: []
});

test("programas da turma: GB1+GB2 exige os dois; desconhecido é vazio", () => {
  assert.deepEqual(programasDaTurma({ programa: "GB1+GB2" }), ["GB1", "GB2"]);
  assert.deepEqual(programasDaTurma({ programa: "Kids" }), ["Kids"]);
  assert.deepEqual(programasDaTurma({ programa: "Yoga" }), []);
});

test("habilitado: precisa de todos os programas da turma", () => {
  assert.equal(habilitado({ programas: ["GB1"] }, { programa: "GB1+GB2" }), false);
  assert.equal(habilitado({ programas: ["GB1", "GB2"] }, { programa: "GB1+GB2" }), true);
  assert.equal(habilitado({ programas: ["Kids"] }, { programa: "GB1" }), false);
  assert.equal(habilitado({ programas: ["GB1"] }, { programa: "Yoga" }), false);
});

test("professor sem programas (cadastro antigo) não é habilitado para nada", () => {
  assert.equal(habilitado({}, { programa: "GB1" }), false);
  assert.equal(habilitado({ programas: null }, { programa: "Kids" }), false);
});

test("habilitados da turma, por nome", () => {
  const d = base();
  assert.deepEqual(professoresHabilitados(d.professores, d.turmas[0]).map(p => p.id), ["p2", "p1"]);
  assert.deepEqual(professoresHabilitados(d.professores, d.turmas[2]).map(p => p.id), ["p3", "p2"]);
});

test("dono da aula: aberta = ninguém; exceção = substituto; senão o da turma", () => {
  const d = base();
  assert.equal(donoDaAula(d, "t1", "2026-12-01"), "p1");
  d.aulasDadas.push({ id: "t1_2026-12-08", turmaId: "t1", data: "2026-12-08", professorId: "p2" });
  d.aulasDadas.push({ id: "t1_2026-12-15", turmaId: "t1", data: "2026-12-15", aberta: true });
  assert.equal(donoDaAula(d, "t1", "2026-12-08"), "p2");
  assert.equal(donoDaAula(d, "t1", "2026-12-15"), null);
  assert.equal(donoDaAula(d, "zz", "2026-12-15"), null);
});

test("definir professor: em aberto e de volta ao da turma não deixa exceção", () => {
  const d = base();
  definirProfessorDaAula(d, "t1_2026-12-08", null);
  assert.equal(d.aulasDadas[0].aberta, true);
  assert.equal(donoDaAula(d, "t1", "2026-12-08"), null);
  definirProfessorDaAula(d, "t1_2026-12-08", "p2");
  assert.equal(d.aulasDadas[0].aberta, undefined);
  assert.equal(donoDaAula(d, "t1", "2026-12-08"), "p2");
  definirProfessorDaAula(d, "t1_2026-12-08", "p1");
  assert.deepEqual(d.aulasDadas, []);
});

test("definir professor preserva o 'contar' da aula", () => {
  const d = base();
  d.aulasDadas.push({ id: "t1_2026-12-08", turmaId: "t1", data: "2026-12-08", contar: true });
  definirProfessorDaAula(d, "t1_2026-12-08", null);
  definirProfessorDaAula(d, "t1_2026-12-08", "p1");
  assert.deepEqual(d.aulasDadas, [{ id: "t1_2026-12-08", turmaId: "t1", data: "2026-12-08", contar: true }]);
});

test("aulas do período, em ordem, com dono e aberta", () => {
  const d = base();
  definirProfessorDaAula(d, "t2_2026-12-03", null);
  const l = aulasDoPeriodo(d, "2026-12-01", "2026-12-05");
  assert.deepEqual(l.map(a => a.id), ["t1_2026-12-01", "t2_2026-12-03", "t3_2026-12-05"]);
  assert.equal(l[1].aberta, true);
  assert.equal(l[1].professorId, null);
  assert.equal(l[1].professorDaTurma, "p2");
  assert.equal(l[0].aberta, false);
});

import { pendenciasEquipe } from "../js/logica/escala.js";
test("pendências da equipe: aula sem professor até amanhã e trocas das últimas 48h", () => {
  const d = base();
  const agora = Date.UTC(2026, 11, 8, 12); // 08/12 meio-dia
  d.aulasDadas = [
    { id: "t2_2026-12-09", turmaId: "t2", data: "2026-12-09", aberta: true }, // quarta? t2 é quinta: não é aula
    { id: "t2_2026-12-10", turmaId: "t2", data: "2026-12-10", aberta: true }, // depois de amanhã: não conta
    { id: "t1_2026-12-08", turmaId: "t1", data: "2026-12-08", aberta: true, trocadoEm: agora - 3600e3, trocadoPor: "p1" }, // hoje: conta
    { id: "t1_2026-12-01", turmaId: "t1", data: "2026-12-01", aberta: true }, // passou: não conta
    { id: "t3_2026-12-12", turmaId: "t3", data: "2026-12-12", professorId: "p2", trocadoEm: agora - 3 * 86400e3 } // troca velha
  ];
  const r = pendenciasEquipe(d, "2026-12-08", agora);
  assert.equal(r.semProfessor, 1);
  assert.equal(r.trocasRecentes, 1);
});
