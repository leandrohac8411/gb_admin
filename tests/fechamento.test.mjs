import { test } from "node:test";
import assert from "node:assert/strict";
import { aulasDoMes, resumoFechamento, despesasDoFechamento, mesFechado, trocarProfessor, marcarContar } from "../js/logica/fechamento.js";

// Dezembro/2026: 01 é terça. Turma t1 = terça 19h (Rafael), t2 = quinta 7h (Camila), t3 = sábado kids (Rafael).
const base = () => ({
  professores: [{ id: "p1", nome: "Rafael", valorAula: 50 }, { id: "p2", nome: "Camila", valorAula: 60 }, { id: "p3", nome: "Bruno" }],
  turmas: [{ id: "t1", diaSemana: 2, horario: "19:00", programa: "GB1", professorId: "p1" },
    { id: "t2", diaSemana: 4, horario: "07:00", programa: "GB2", professorId: "p2" },
    { id: "t3", diaSemana: 6, horario: "10:00", programa: "Kids", categoria: "kids", professorId: "p1" }],
  checkins: [
    { alunoId: "a1", turmaId: "t1", data: "2026-12-01", hora: "19:00" }, { alunoId: "a2", turmaId: "t1", data: "2026-12-01", hora: "19:00" },
    { alunoId: "a1", turmaId: "t1", data: "2026-12-08", hora: "19:00" },
    { alunoId: "a3", turmaId: "t2", data: "2026-12-03", hora: "07:00" },
    { alunoId: "k1", turmaId: "t3", data: "2026-12-05", hora: "10:00" },
    { alunoId: "a1", turmaId: "t1", data: "2026-11-24", hora: "19:00" }
  ],
  aulasDadas: [], despesas: []
});

test("aulas do mês: cada dia da grade até hoje, com quantos alunos e quem deu", () => {
  const aulas = aulasDoMes(base(), "2026-12", "2026-12-08");
  // t1: 01 e 08 · t2: 03 · t3: 05 (dias até hoje)
  assert.deepEqual(aulas.map(a => a.id), ["t1_2026-12-01", "t2_2026-12-03", "t3_2026-12-05", "t1_2026-12-08"]);
  assert.equal(aulas[0].alunos, 2);
  assert.equal(aulas[0].professorId, "p1");
  assert.equal(aulas[0].contou, true);
});

test("aula da grade sem nenhuma presença aparece, mas não conta", () => {
  const d = base();
  d.checkins = d.checkins.filter(c => c.data !== "2026-12-03");
  const a = aulasDoMes(d, "2026-12", "2026-12-08").find(x => x.id === "t2_2026-12-03");
  assert.equal(a.alunos, 0);
  assert.equal(a.contou, false);
});

test("mês inteiro no passado: todas as semanas; dia futuro não entra", () => {
  assert.equal(aulasDoMes(base(), "2026-11", "2026-12-08").filter(a => a.turmaId === "t1").length, 4);
  assert.equal(aulasDoMes(base(), "2026-12", "2026-12-08").filter(a => a.data > "2026-12-08").length, 0);
});

test("resumo: aulas que contaram × valor da aula de cada professor", () => {
  const r = resumoFechamento(base(), "2026-12", "2026-12-08");
  const rafael = r.professores.find(p => p.professorId === "p1"), camila = r.professores.find(p => p.professorId === "p2");
  assert.equal(rafael.aulas, 3);   // t1 01 e 08 + kids 05
  assert.equal(rafael.total, 150);
  assert.equal(camila.aulas, 1);
  assert.equal(camila.total, 60);
  assert.equal(r.total, 210);
  assert.equal(r.professores.some(p => p.professorId === "p3"), false, "quem não deu aula fica de fora");
});

test("substituição: a aula passa a contar para quem deu", () => {
  const d = base();
  trocarProfessor(d, "t1_2026-12-01", "p2");
  const r = resumoFechamento(d, "2026-12", "2026-12-08");
  assert.equal(r.professores.find(p => p.professorId === "p1").aulas, 2);
  assert.equal(r.professores.find(p => p.professorId === "p2").aulas, 2);
  assert.deepEqual(d.aulasDadas, [{ id: "t1_2026-12-01", turmaId: "t1", data: "2026-12-01", professorId: "p2" }]);
  trocarProfessor(d, "t1_2026-12-01", "p1");
  assert.deepEqual(d.aulasDadas, [], "voltar ao professor da turma apaga a exceção");
});

test("'contar' uma aula sem alunos (o professor foi, ninguém apareceu)", () => {
  const d = base();
  d.checkins = d.checkins.filter(c => c.data !== "2026-12-03");
  marcarContar(d, "t2_2026-12-03", true);
  assert.equal(aulasDoMes(d, "2026-12", "2026-12-08").find(x => x.id === "t2_2026-12-03").contou, true);
  marcarContar(d, "t2_2026-12-03", false);
  assert.deepEqual(d.aulasDadas, []);
});

test("professor sem valor por aula: conta as aulas e avisa (total zero)", () => {
  const d = base();
  trocarProfessor(d, "t2_2026-12-03", "p3");
  const bruno = resumoFechamento(d, "2026-12", "2026-12-08").professores.find(p => p.professorId === "p3");
  assert.equal(bruno.aulas, 1);
  assert.equal(bruno.total, 0);
  assert.equal(bruno.semValor, true);
});

test("fechar o mês: uma despesa 'Professores' por professor, sem pagar; e saber se já fechou", () => {
  const d = base();
  const r = resumoFechamento(d, "2026-12", "2026-12-08");
  let n = 0;
  const ds = despesasDoFechamento(r, "2026-12", () => `dp${++n}`);
  assert.equal(ds.length, 2);
  assert.deepEqual(ds.find(x => x.professorId === "p1"), { id: "dp2", data: "2026-12-31", categoria: "Professores", descricao: "Aulas de dezembro · Rafael (3 aulas)", valor: 150, pago: false, fechamento: "2026-12", professorId: "p1" });
  assert.equal(mesFechado(d.despesas, "2026-12"), false);
  d.despesas.push(...ds);
  assert.equal(mesFechado(d.despesas, "2026-12"), true);
  assert.equal(mesFechado(d.despesas, "2026-11"), false);
});

test("aula em aberto (troca sem ninguém) com presença vai para 'sem professor'", () => {
  const d = base();
  d.aulasDadas.push({ id: "t1_2026-12-01", turmaId: "t1", data: "2026-12-01", aberta: true });
  const r = resumoFechamento(d, "2026-12", "2026-12-08");
  assert.equal(r.semProfessor, 1);
  assert.equal(r.professores.find(p => p.professorId === "p1").aulas, 2); // 08 (GB1) e 05 (kids)
});

test("aula só com convidados conta como aula dada", () => {
  const d = base();
  d.checkins = d.checkins.filter(c => c.data !== "2026-12-03");
  d.convidados = [{ id: "cv1", nome: "João", turmaId: "t2", data: "2026-12-03" }];
  const a = aulasDoMes(d, "2026-12", "2026-12-08").find(x => x.id === "t2_2026-12-03");
  assert.equal(a.contou, true);
  assert.equal(a.convidados, 1);
});

test("trocar quem deu e marcar contar preservam 'aberta' e a troca", () => {
  const d = base();
  d.aulasDadas.push({ id: "t1_2026-12-01", turmaId: "t1", data: "2026-12-01", aberta: true, trocadoEm: 5, trocadoPor: "p1" });
  marcarContar(d, "t1_2026-12-01", true);
  assert.equal(d.aulasDadas[0].aberta, true);
  assert.equal(d.aulasDadas[0].trocadoPor, "p1");
});
