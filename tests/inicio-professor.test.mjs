// Novo Início do professor: aulas de hoje, a semana em números e o que falta resolver (aula sem presença,
// avaliação nova da turma). O conteúdo técnico da aula fica na tela da aula.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { montarEstadoProfessor, resumoDoInicio } from "../js/logica/portal-professor.js";

const HOJE = "2026-12-08"; // terça
const equipe = () => ({
  professores: { p1: { nome: "Rafael", programas: ["GB1", "GB2"] } },
  turmas: { t0: { diaSemana: 2, horario: "07:00", programa: "GB1", categoria: "adulto", professorId: "p1" },
    t1: { diaSemana: 2, horario: "19:00", programa: "GB1", categoria: "adulto", professorId: "p1" },
    t2: { diaSemana: 1, horario: "12:30", programa: "GB2", categoria: "adulto", professorId: "p1" },
    t4: { diaSemana: 4, horario: "19:00", programa: "GB1", categoria: "adulto", professorId: "p1" },
    t6: { diaSemana: 6, horario: "10:00", programa: "GB1", categoria: "adulto", professorId: "p1" } },
  escala: {}, cronograma: [], ancoras: [], academia: { nome: "GB" }, convidados: []
});
const estado = (espelho = {}) => {
  const e = montarEstadoProfessor({ equipe: equipe(), espelho: { alunos: {}, presencas: {}, ...espelho }, trocas: [], assuntos: [], pedidos: [] }, "p1", HOJE, "12:00");
  return { ...e, espelho: { alunos: {}, presencas: {}, ...espelho } };
};

test("hoje: as aulas do dia, com a que já passou marcada", () => {
  const r = resumoDoInicio(estado(), HOJE, "12:00");
  assert.deepEqual(r.hoje.map(x => [x.aula.turmaId, x.passou]), [["t0", true], ["t1", false]]);
  assert.equal(r.proxima.turmaId, "t1");
});

test("semana de segunda a domingo: dadas e a dar", () => {
  const r = resumoDoInicio(estado(), HOJE, "12:00");
  // seg 07/12 12h30 (dada), ter 08/12 07h (dada) e 19h, qui 10/12, sáb 12/12
  assert.deepEqual(r.semana, { total: 5, dadas: 2, aDar: 3 });
});

test("pendência: aula dos últimos 7 dias sem nenhuma presença", () => {
  const r = resumoDoInicio(estado({ presencas: { "t6_2026-12-05": ["a1"] } }), HOJE, "12:00");
  const ids = r.pendencias.map(p => p.aula.id);
  assert.ok(ids.includes("t2_2026-12-07"));
  assert.ok(ids.includes("t0_2026-12-08"));
  assert.ok(!ids.includes("t6_2026-12-05"));
  assert.ok(r.pendencias.every(p => p.aula.data >= "2026-12-01"));
  assert.ok(r.pendencias.length <= 3);
});

test("avaliações da turma nos últimos 7 dias, da mais recente", () => {
  const fb = { "t2_2026-12-07": { respostas: 3, media: 4.7 }, "t4_2026-12-03": { respostas: 2, media: 4 }, "t4_2026-11-26": { respostas: 5, media: 5 } };
  const r = resumoDoInicio(estado({ feedback: fb }), HOJE, "12:00");
  assert.deepEqual(r.avaliacoes.map(x => [x.aula.id, x.respostas]), [["t2_2026-12-07", 3], ["t4_2026-12-03", 2]]);
});

test("sem aula hoje: a próxima é a primeira da agenda", () => {
  const e = montarEstadoProfessor({ equipe: equipe(), espelho: { alunos: {}, presencas: {} } }, "p1", "2026-12-09", "08:00");
  const r = resumoDoInicio({ ...e, espelho: {} }, "2026-12-09", "08:00");
  assert.deepEqual(r.hoje, []);
  assert.equal(r.proxima.id, "t4_2026-12-10");
});

test("a tela do Início não abre mais as técnicas da aula", async () => {
  const s = await readFile(new URL("../js/professor/telas/inicio.js", import.meta.url), "utf8");
  assert.doesNotMatch(s, /temasHTML/);
  assert.match(s, /resumoDoInicio/);
  for (const t of ["Suas aulas de hoje", "Esta semana", "Pendências", "Cronômetro"]) assert.match(s, new RegExp(t));
});

test("semana sem 'a dar'; aula com opções numa folha e o conteúdo sempre aberto", async () => {
  const ini = await readFile(new URL("../js/professor/telas/inicio.js", import.meta.url), "utf8");
  assert.doesNotMatch(ini, /a dar/);
  assert.match(ini, /aulas dadas/);
  const aula = await readFile(new URL("../js/professor/telas/aula.js", import.meta.url), "utf8");
  for (const t of ["opcoesDaAula(ctx, aula)", "Conteúdo da aula", '<section class="card pp-conteudo-aberto">']) assert.ok(aula.includes(t), t);
  assert.doesNotMatch(aula, /id="pp-passar"/);
});

test("na hora da aula: de 15 min antes até o fim (duração da turma, 60 min se não tiver)", async () => {
  const { naHoraDaAula } = await import("../js/logica/portal-professor.js");
  const a = { data: HOJE, horario: "19:00", turma: { duracaoMin: 90 } };
  assert.equal(naHoraDaAula(a, HOJE, "18:44"), false);
  assert.equal(naHoraDaAula(a, HOJE, "18:45"), true);
  assert.equal(naHoraDaAula(a, HOJE, "20:29"), true);
  assert.equal(naHoraDaAula(a, HOJE, "20:30"), false);
  assert.equal(naHoraDaAula({ ...a, turma: {} }, HOJE, "20:00"), false);
  assert.equal(naHoraDaAula(a, "2026-12-09", "19:00"), false);
  const s = await readFile(new URL("../js/professor/telas/inicio.js", import.meta.url), "utf8");
  assert.match(s, /naHora \? "Iniciar aula" : "Abrir aula"/);
});

test("o cartão da próxima aula diz quando é (agora, hoje, amanhã ou em N dias); o cronômetro da aula fica na tela da aula", async () => {
  const s = await readFile(new URL("../js/professor/telas/inicio.js", import.meta.url), "utf8");
  for (const t of ["Aula sua · agora", "Aula sua · hoje", "Amanhã", "em ${dias} dias"]) assert.ok(s.includes(t), t);
  assert.doesNotMatch(s, /#cronometro\//);
});

test("Início enxuto: a próxima aula em vermelho, as outras do dia em linha e os outros itens em cartões quadrados", async () => {
  const s = await readFile(new URL("../js/professor/telas/inicio.js", import.meta.url), "utf8");
  assert.match(s, /class="prog pp-hoje-hero"/);
  assert.match(s, /class="pp-hoje-linha/);
  assert.match(s, /class="pp-quadros"/);
  for (const t of ['data-q="semana"', 'data-q="avaliar"', 'data-q="pendencias"', 'data-q="abertas"', "Iniciar aula", "Cronômetro livre"]) assert.ok(s.includes(t), t);
  // Pendências e aulas em aberto abrem numa folha (a lista comprida saiu do Início).
  assert.match(s, /abrirFolha\(/);
  assert.match(s, /pegarAula\(ctx, abertas\[/);
  const css = await readFile(new URL("../css/professor.css", import.meta.url), "utf8");
  assert.match(css, /\.pp-quadros\{display:grid;grid-template-columns:1fr 1fr/);
  assert.match(css, /aspect-ratio:1\/1/);
});

test("durante a aula ela continua sendo a próxima (cartão vermelho); passa quando termina", async () => {
  const { resumoDoInicio } = await import("../js/logica/portal-professor.js");
  const a19 = { id: "t1_" + HOJE, turmaId: "t1", data: HOJE, horario: "19:00", turma: { duracaoMin: 60 } };
  const a20 = { id: "t2_" + HOJE, turmaId: "t2", data: HOJE, horario: "20:00", turma: { duracaoMin: 60 } };
  const e = { minhasAulas: [a19, a20], aulasPassadas: [], abertas: [], presentes: () => [], espelho: {} };
  assert.equal(resumoDoInicio(e, HOJE, "19:30").proxima.id, a19.id);
  assert.equal(resumoDoInicio(e, HOJE, "20:00").proxima.id, a20.id);
  assert.deepEqual(resumoDoInicio(e, HOJE, "20:00").hoje.map(x => x.passou), [true, false]);
});
