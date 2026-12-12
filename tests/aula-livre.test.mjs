// Aula livre (ex.: sábado): a presença é registrada (foto, chamada, check-in), mas não conta como presença
// para graduação, frequência, metas e relatórios.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ehAulaLivre, presencasQueContam, ROTULO_AULA_LIVRE } from "../js/logica/aula-livre.js";

const turmas = [{ id: "t-seg", diaSemana: 1 }, { id: "t-sab", diaSemana: 6, livre: true }];
const checkins = [
  { alunoId: "a1", turmaId: "t-seg", data: "2026-12-07" },
  { alunoId: "a1", turmaId: "t-sab", data: "2026-12-12" },
  { alunoId: "a2", turmaId: "t-apagada", data: "2026-12-01" }
];

test("turma marcada como livre é aula livre; as outras não", () => {
  assert.equal(ehAulaLivre(turmas[1]), true);
  assert.equal(ehAulaLivre(turmas[0]), false);
  assert.equal(ehAulaLivre(undefined), false);
});

test("presenças que contam: tira só as de aula livre (turma apagada continua contando)", () => {
  const r = presencasQueContam({ turmas, checkins });
  assert.deepEqual(r.map(c => c.turmaId), ["t-seg", "t-apagada"]);
});

test("sem aula livre, devolve a mesma lista (nada muda)", () => {
  const d = { turmas: [turmas[0]], checkins };
  assert.equal(presencasQueContam(d), checkins);
});

test("dados sem listas não quebram", () => {
  assert.deepEqual(presencasQueContam({}), []);
});

test("rótulo mostrado nas telas", () => {
  assert.equal(ROTULO_AULA_LIVRE, "Aula livre · não conta como presença");
});

// ---- Fora das contagens (comportamento) ----
import { resumoDashboard } from "../js/logica/indicadores.js";
import { publico } from "../js/logica/publicos.js";
import { varsDoAluno } from "../js/logica/modelos.js";
import { espelhoAluno } from "../js/logica/portal.js";
import { gerarDados } from "../js/dados-ficticios.js";

const HOJE = "2026-12-12";
// Base de exemplo com uma turma de sábado marcada como livre e um aluno que só foi nela nos últimos 30 dias.
function base() {
  const d = gerarDados(HOJE);
  d.mensalidades ||= []; d.prospects ||= []; d.eventos ||= [];
  const sab = { id: "t-sab", diaSemana: 6, horario: "10:00", programa: "GB1+GB2", categoria: "adulto", duracaoMin: 90, livre: true };
  d.turmas.push(sab);
  const a = d.alunos.find(x => x.status === "ativo" && x.categoria !== "kids" && x.desde < "2026-10-01");
  d.checkins = d.checkins.filter(c => c.alunoId !== a.id);
  for (const data of ["2026-11-21", "2026-11-28", "2026-12-05", "2026-12-12"]) d.checkins.push({ id: "c" + data, alunoId: a.id, turmaId: "t-sab", data, hora: "10:00" });
  return { d, a };
}

test("aulas nos últimos 30 dias ({{aulas30}}): aula livre não conta", () => {
  const { d, a } = base();
  assert.equal(varsDoAluno(a, d, HOJE).aulas30, "0");
});

test("check-ins do mês no dashboard: aula livre não conta", () => {
  const { d } = base();
  const com = resumoDashboard(d, HOJE).checkinsMes;
  d.turmas.find(t => t.id === "t-sab").livre = false;
  assert.equal(resumoDashboard(d, HOJE).checkinsMes, com + 2);
});

test("quem só foi em aula livre continua na lista de sumidos", () => {
  const { d, a } = base();
  assert.ok(publico("sumidos", d, HOJE).some(x => x.id === a.id));
});

test("portal do aluno: aula livre não conta para o próximo grau", () => {
  const { d, a } = base();
  const sem = espelhoAluno(d, a, HOJE).proximoPasso.aulas;
  d.turmas.find(t => t.id === "t-sab").livre = false;
  assert.equal(espelhoAluno(d, a, HOJE).proximoPasso.aulas, sem + 4);
});

// ---- Portais ----
import { espelhoGrade } from "../js/logica/portal.js";
import { espelhoEquipe } from "../js/logica/portal-equipe.js";
import { montarEstadoDiario, aulaParaGravar } from "../js/logica/portal-diario.js";
import { progressoSemana, progressoMes, progressoRoxa, horasTatame } from "../js/aluno/logica/metas.js";

test("grade do portal do aluno e espelho do professor levam a marcação de aula livre", () => {
  const { d } = base();
  assert.equal(espelhoGrade(d, HOJE).turmas["t-sab"].livre, true);
  assert.equal(espelhoGrade(d, HOJE).turmas[d.turmas[0].id].livre, undefined);
  assert.equal(espelhoEquipe(d, HOJE).turmas["t-sab"].livre, true);
});

test("Diário do aluno: aula livre aparece marcada e não vai para o texto gravado", () => {
  const grade = { turmas: { "t-sab": { diaSemana: 6, horario: "10:00", programa: "GB1+GB2", livre: true }, "t-seg": { diaSemana: 1, horario: "19:00", programa: "GB1" } } };
  const portal = { presencas: [{ turmaId: "t-sab", data: "2026-12-12" }, { turmaId: "t-seg", data: "2026-12-07" }] };
  const e = montarEstadoDiario({ portal, grade, diario: [{ id: "t-sab_2026-12-12", livre: false, aprendi: "x" }], pendentes: [], prefs: {} });
  const sab = e.aulas.find(a => a.turmaId === "t-sab"), seg = e.aulas.find(a => a.turmaId === "t-seg");
  assert.equal(sab.livre, true);
  assert.equal(seg.livre, false);
  assert.ok(!JSON.parse(aulaParaGravar(sab)).hasOwnProperty("livre"));
});

test("metas do aluno não contam aula livre; horas de tatame contam", () => {
  const aulas = [{ data: "2026-12-07", duracaoMin: 60 }, { data: "2026-12-12", duracaoMin: 90, livre: true }];
  assert.equal(progressoSemana(aulas, HOJE, 2).feitas, 1);
  assert.equal(progressoMes(aulas, HOJE, 2).feitas, 1);
  assert.equal(progressoRoxa(aulas, 100).feitas, 1);
  assert.equal(horasTatame(aulas), 2.5);
});
