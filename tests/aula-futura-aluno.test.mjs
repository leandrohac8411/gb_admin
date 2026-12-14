// Portal do aluno: nas próximas aulas, quem vai dar a aula de verdade (escala + trocas do /professor)
// e o assunto extra que o professor escreveu. Dados de exemplo; nada do banco de produção.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { espelhoGrade } from "../js/logica/portal.js";
import { aulasDoAluno } from "../js/logica/portal-aula-aluno.js";
import { montarEstadoDiario } from "../js/logica/portal-diario.js";

const HOJE = "2026-12-14"; // segunda
const d = {
  turmas: [
    { id: "t1", diaSemana: 1, horario: "19:00", programa: "GB1", categoria: "adulto", professorId: "p1" },
    { id: "t2", diaSemana: 3, horario: "07:00", programa: "GB2", categoria: "adulto", professorId: "p2" },
    { id: "tk", diaSemana: 2, horario: "17:00", programa: "Kids", categoria: "kids", professorId: "p3" },
    { id: "tc", diaSemana: 4, horario: "10:00", programa: "GB1", categoria: "competicao", professorId: "p1" }
  ],
  professores: [{ id: "p1", nome: "Diego Farias" }, { id: "p2", nome: "Carla Mota" }, { id: "p3", nome: "Rafael Lima" }],
  aulasDadas: [
    { id: "t1_2026-12-21", turmaId: "t1", data: "2026-12-21", professorId: "p2" },
    { id: "t2_2026-12-16", turmaId: "t2", data: "2026-12-16", aberta: true },
    { id: "t1_2026-12-14", turmaId: "t1", data: "2026-12-14", contar: true },
    { id: "t1_2026-01-05", turmaId: "t1", data: "2026-01-05", professorId: "p3" },
    { id: "tc_2026-12-17", turmaId: "tc", data: "2026-12-17", professorId: "p2" }
  ],
  alunos: [{ id: "a1", nome: "Ana Souza" }],
  config: {}
};

test("espelhoGrade leva os nomes dos professores e a escala das aulas do portal", () => {
  const g = espelhoGrade(d, HOJE);
  assert.deepEqual(g.professores, { p1: "Diego Farias", p2: "Carla Mota", p3: "Rafael Lima" });
  assert.deepEqual(g.escala, { "t1_2026-12-21": "p2", "t2_2026-12-16": null });
  const txt = JSON.stringify(g);
  assert.ok(!txt.includes("Ana Souza") && !txt.includes('"a1"'), "nada de aluno no espelho");
});

test("quem dá a aula: troca do professor > escala do painel > professor da turma", () => {
  const g = espelhoGrade(d, HOJE);
  const trocas = [
    { id: "t1_2026-12-14", turmaId: "t1", data: "2026-12-14", de: "p1", para: "p3" },
    { id: "t1_2026-12-21", turmaId: "t1", data: "2026-12-21", de: "p2", para: null }
  ];
  const x = aulasDoAluno({ grade: g, trocas, assuntos: [] });
  assert.equal(x.professor("t1", "2026-12-14"), "Rafael Lima", "trocou na hora");
  assert.equal(x.professor("t1", "2026-12-21"), "", "passou e ficou em aberto");
  assert.equal(x.professor("t2", "2026-12-16"), "", "em aberto na escala");
  assert.equal(x.professor("t2", "2026-12-23"), "Carla Mota", "sem exceção: o da turma");
  assert.equal(x.professor("tk", "2026-12-15"), "Rafael Lima", "kids também");
});

test("grade antiga (sem escala nem nomes) continua com o professor da turma", () => {
  const g = { turmas: { t1: { diaSemana: 1, horario: "19:00", programa: "GB1", professor: "Diego Farias" } } };
  const x = aulasDoAluno({ grade: g, trocas: [{ id: "t1_2026-12-14", para: "p9" }], assuntos: [] });
  assert.equal(x.professor("t1", "2026-12-21"), "Diego Farias");
  assert.equal(x.professor("t1", "2026-12-14"), "Diego Farias", "troca para professor sem nome conhecido não apaga o da turma");
  assert.equal(x.professor("zz", "2026-12-21"), "");
});

test("assunto extra: o texto que o professor escreveu para aquela aula", () => {
  const assuntos = [
    { id: "t1_2026-12-14", turmaId: "t1", data: "2026-12-14", professorId: "p1", texto: "  Saída de montada com upa  " },
    { id: "t2_2026-12-16", turmaId: "t2", data: "2026-12-16", professorId: "p2", texto: "", tema: "Guarda fechada" }
  ];
  const x = aulasDoAluno({ grade: espelhoGrade(d, HOJE), trocas: [], assuntos });
  assert.equal(x.assunto("t1", "2026-12-14"), "Saída de montada com upa");
  assert.equal(x.assunto("t2", "2026-12-16"), "", "só plano do dia, sem assunto extra");
  assert.equal(x.assunto("t1", "2026-12-21"), "");
});

test("montarEstadoDiario expõe professorDaAula e assuntoDaAula para as telas", () => {
  const g = espelhoGrade(d, HOJE);
  const e = montarEstadoDiario({ portal: {}, grade: g, diario: [], pendentes: [], prefs: {},
    trocas: [{ id: "t1_2026-12-14", para: "p2" }], assuntos: [{ id: "t1_2026-12-14", texto: "Treino de queda" }] });
  assert.equal(e.professorDaAula("t1", "2026-12-14"), "Carla Mota");
  assert.equal(e.assuntoDaAula("t1", "2026-12-14"), "Treino de queda");
  const sem = montarEstadoDiario({ portal: {}, grade: g, diario: [], pendentes: [], prefs: {} });
  assert.equal(sem.professorDaAula("t1", "2026-12-14"), "Diego Farias");
});

for (const arq of ["firestore.rules", "firestore.rules.fase2"]) {
  const regras = readFileSync(new URL(`../${arq}`, import.meta.url), "utf8");
  const bloco = nome => { const i = regras.indexOf(`match /${nome}`); assert.ok(i >= 0); return regras.slice(i, regras.indexOf("\n    }", i)); };
  test(`${arq}: o aluno só lê as trocas e os assuntos da aula (não grava nem apaga)`, () => {
    for (const nome of ["academias/{a}/trocasAula/{id}", "academias/{a}/assuntosAula/{id}"]) {
      const linhas = bloco(nome).split("\n");
      assert.ok(linhas.find(l => l.includes("allow read")).includes("alunoDa(a)"), `${nome}: leitura do aluno`);
      for (const l of linhas.filter(l => /allow (create|update|delete|write)/.test(l))) assert.ok(!l.includes("alunoDa"), `${nome}: ${l.trim()}`);
    }
  });
}

test("telas do aluno usam o professor e o assunto da aula", () => {
  for (const tela of ["grade", "turma"]) {
    const src = readFileSync(new URL(`../js/aluno/telas/${tela}.js`, import.meta.url), "utf8");
    assert.ok(src.includes("professorDaAula("), `${tela}: professor da aula`);
    assert.ok(src.includes("assuntoDaAula("), `${tela}: assunto extra`);
  }
  const nuvem = readFileSync(new URL("../js/aluno/nuvem.js", import.meta.url), "utf8");
  assert.ok(nuvem.includes('caminho("trocasAula")') && nuvem.includes('caminho("assuntosAula")'));
});
