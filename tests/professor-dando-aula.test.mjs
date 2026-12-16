// Professor na aula: na aula que ele dá (escala + trocas) não vira presença; em qualquer outra, treina pela ficha ligada.
import { test } from "node:test";
import assert from "node:assert/strict";
import { professorDandoAula } from "../js/logica/professor-aluno.js";
import { escolhaInicial } from "../js/logica/reconhecimento.js";
import { juntarPresencasProfessor } from "../js/logica/portal-equipe.js";

const base = () => ({
  professores: [{ id: "p1", nome: "Lucas", alunoId: "a9" }, { id: "p2", nome: "Douglas", alunoId: "" }],
  turmas: [{ id: "t7", diaSemana: 2, horario: "07:00", programa: "GB1+GB2", professorId: "p1" },
    { id: "t20", diaSemana: 2, horario: "20:00", programa: "GB1+GB2", professorId: "p2" }],
  alunos: [{ id: "a9", nome: "Lucas", status: "ativo", plano: "Professor" }, { id: "a1", nome: "Ana", status: "ativo" }],
  aulasDadas: [], checkins: []
});
const TER = "2026-12-15";

test("professorDandoAula: a ficha dele (ou o id de professor) na aula que ele dá", () => {
  const d = base();
  assert.equal(professorDandoAula(d, "a9", "t7", TER), true);
  assert.equal(professorDandoAula(d, "p1", "t7", TER), true);
  assert.equal(professorDandoAula(d, "a9", "t20", TER), false, "aula do Douglas: o Lucas está treinando");
  assert.equal(professorDandoAula(d, "a1", "t7", TER), false);
  d.aulasDadas.push({ id: `t7_${TER}`, professorId: "p2" });
  assert.equal(professorDandoAula(d, "a9", "t7", TER), false, "trocou: quem deu foi o Douglas");
});

test("foto: professor reconhecido já vem marcado quando a aula não é dele; ficha dele não marca na aula dele", () => {
  const d = base(), ctx = { dando: id => professorDandoAula(d, id, "t20", TER), alunoDoProf: id => d.professores.find(p => p.id === id)?.alunoId || "" };
  assert.equal(escolhaInicial({ alunoId: "p1", professor: true, estado: "reconhecido" }, ctx).marcado, true, "Lucas treinando na aula do Douglas");
  assert.equal(escolhaInicial({ alunoId: "p2", professor: true, estado: "reconhecido" }, ctx).marcado, false, "Douglas dando a aula");
  const ctx7 = { dando: id => professorDandoAula(d, id, "t7", TER), alunoDoProf: ctx.alunoDoProf };
  assert.equal(escolhaInicial({ alunoId: "a9", estado: "reconhecido" }, ctx7).marcado, false, "rosto da ficha do Lucas na aula dele");
  assert.equal(escolhaInicial({ alunoId: "p1", professor: true, estado: "reconhecido" }, ctx7).marcado, false);
  assert.equal(escolhaInicial({ alunoId: "a1", estado: "reconhecido" }, ctx7).marcado, true);
  assert.equal(escolhaInicial({ alunoId: "a1", estado: "reconhecido" }).marcado, true, "sem contexto, como antes");
});

test("presença mandada pelo portal do professor: a ficha de quem deu a aula não entra", () => {
  const d = base(); let n = 0;
  juntarPresencasProfessor(d, [{ turmaId: "t7", data: TER, professorId: "p1", alunoIds: ["a9", "a1"] }], () => `c${++n}`, TER);
  assert.deepEqual(d.checkins.map(c => c.alunoId), ["a1"]);
  juntarPresencasProfessor(d, [{ turmaId: "t20", data: TER, professorId: "p2", alunoIds: ["a9"] }], () => `c${++n}`, TER);
  assert.ok(d.checkins.some(c => c.alunoId === "a9" && c.turmaId === "t20"), "na aula do Douglas o Lucas treinou");
});

test("presencasQueContam: presença antiga do professor na aula que ele deu não conta (nada é apagado)", async () => {
  const { presencasQueContam } = await import("../js/logica/aula-livre.js");
  const d = base();
  d.checkins = [{ id: "c1", alunoId: "a9", turmaId: "t7", data: TER }, { id: "c2", alunoId: "a9", turmaId: "t20", data: TER }, { id: "c3", alunoId: "a1", turmaId: "t7", data: TER }];
  assert.deepEqual(presencasQueContam(d).map(c => c.id), ["c2", "c3"]);
  assert.equal(d.checkins.length, 3);
});
