import { test } from "node:test";
import assert from "node:assert/strict";
import { avaliacaoDaAula, juntarAvaliacoesAula, feedbackDoProfessor, precisaRevisar, MIN_RESPOSTAS, DIAS_FEEDBACK } from "../js/logica/feedback-aula.js";

const HOJE = "2026-12-08"; // terça
const base = () => ({
  professores: [{ id: "p1", nome: "Rafael" }, { id: "p2", nome: "Camila" }],
  turmas: [{ id: "t1", diaSemana: 2, horario: "19:00", programa: "GB1", professorId: "p1" }],
  alunos: [{ id: "a1", nome: "Ana" }, { id: "a2", nome: "Beto" }, { id: "a3", nome: "Caio" }],
  aulasDadas: [], avaliacoesAula: []
});
const ped = (alunoId, data, tecnicas, dificuldade = null, turmaId = "t1") => ({ id: `${alunoId}_${turmaId}_${data}`, alunoId, turmaId, data, tecnicas, dificuldade });

test("constantes do desenho", () => { assert.equal(MIN_RESPOSTAS, 1); assert.equal(DIAS_FEEDBACK, 90); });

test("avaliacaoDaAula: só técnicas com resultado, no máximo 20", () => {
  assert.deepEqual(avaliacaoDaAula({ tecnicas: [{ nome: "Raspagem", resultado: "bem" }, { nome: "X", resultado: null }], dificuldade: 3 }),
    { tecnicas: { Raspagem: "bem" }, dificuldade: 3 });
  const muitas = Array.from({ length: 25 }, (_, i) => ({ nome: `T${i}`, resultado: "nao" }));
  assert.equal(Object.keys(avaliacaoDaAula({ tecnicas: muitas }).tecnicas).length, 20);
  assert.deepEqual(avaliacaoDaAula({}), { tecnicas: {}, dificuldade: null });
  assert.deepEqual(avaliacaoDaAula({ tecnicas: [{ nome: "x".repeat(81), resultado: "bem" }, { nome: " ", resultado: "bem" }], dificuldade: 9 }), { tecnicas: {}, dificuldade: null });
});

test("juntar: entra, substitui, vazio remove, apaga todos os pedidos", () => {
  const d = base();
  let r = juntarAvaliacoesAula(d, [ped("a1", "2026-12-08", { Raspagem: "bem" }, 3)], HOJE);
  assert.equal(r.mudou, true); assert.deepEqual(r.apagar, ["a1_t1_2026-12-08"]);
  assert.deepEqual(d.avaliacoesAula, [{ id: "t1_2026-12-08_a1", turmaId: "t1", data: "2026-12-08", alunoId: "a1", tecnicas: { Raspagem: "bem" }, dificuldade: 3 }]);
  juntarAvaliacoesAula(d, [ped("a1", "2026-12-08", { Raspagem: "nao" }, 5)], HOJE);
  assert.equal(d.avaliacoesAula.length, 1); assert.deepEqual(d.avaliacoesAula[0].tecnicas, { Raspagem: "nao" });
  r = juntarAvaliacoesAula(d, [ped("a1", "2026-12-08", {}, null)], HOJE);
  assert.equal(r.mudou, true); assert.equal(d.avaliacoesAula.length, 0);
});

test("juntar: pedido estranho é ignorado e apagado", () => {
  const d = base();
  const ruins = [ped("a1", "2026-12-08", { R: "bem" }, null, "tx"), ped("zz", "2026-12-08", { R: "bem" }), ped("a1", "2026-12-08", { R: "talvez" }),
    ped("a2", "2026-12-08", { R: "bem" }, 7), ped("a1", "2026-12-15", { R: "bem" }), ped("a1", "2026-09-08", { R: "bem" }),
    ped("a1", "2026-12-07", { R: "bem" }), ped("a3", "2026-12-08", Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`T${i}`, "bem"])))];
  const r = juntarAvaliacoesAula(d, ruins, HOJE);
  assert.equal(r.mudou, false); assert.equal(d.avaliacoesAula.length, 0); assert.equal(r.apagar.length, ruins.length - 1, "o de data futura fica");
});

test("juntar: poda o que passou de 90 dias", () => {
  const d = base();
  d.avaliacoesAula = [{ id: "t1_2026-09-01_a1", turmaId: "t1", data: "2026-09-01", alunoId: "a1", tecnicas: { R: "bem" }, dificuldade: null }];
  const r = juntarAvaliacoesAula(d, [], HOJE);
  assert.equal(r.mudou, true); assert.equal(d.avaliacoesAula.length, 0);
});

test("feedback: já com 1 resposta, totais por técnica e dificuldade em 3 níveis", () => {
  const d = base();
  assert.deepEqual(feedbackDoProfessor(d, "p1", HOJE), {}, "sem avaliação, nada");
  juntarAvaliacoesAula(d, [ped("a1", "2026-12-08", { Raspagem: "bem" }, 2)], HOJE);
  assert.deepEqual(feedbackDoProfessor(d, "p1", HOJE)["t1_2026-12-08"], { respostas: 1, tecnicas: [{ nome: "Raspagem", bem: 1, asvezes: 0, nao: 0 }], dificuldade: { 1: 1, 3: 0, 5: 0 } });
  juntarAvaliacoesAula(d, [ped("a2", "2026-12-08", { Raspagem: "bem" }, 3)], HOJE);
  juntarAvaliacoesAula(d, [ped("a3", "2026-12-08", { Raspagem: "nao", Passagem: "asvezes" }, 5)], HOJE);
  assert.deepEqual(feedbackDoProfessor(d, "p1", HOJE), { "t1_2026-12-08": { respostas: 3,
    tecnicas: [{ nome: "Raspagem", bem: 2, asvezes: 0, nao: 1 }, { nome: "Passagem", bem: 0, asvezes: 1, nao: 0 }], dificuldade: { 1: 1, 3: 1, 5: 1 } } });
  assert.deepEqual(feedbackDoProfessor(d, "p2", HOJE), {});
});

test("feedback: aula trocada vai para quem deu", () => {
  const d = base();
  d.aulasDadas = [{ id: "t1_2026-12-08", professorId: "p2" }];
  juntarAvaliacoesAula(d, ["a1", "a2", "a3"].map(a => ped(a, "2026-12-08", { R: "bem" })), HOJE);
  assert.deepEqual(feedbackDoProfessor(d, "p1", HOJE), {});
  assert.equal(feedbackDoProfessor(d, "p2", HOJE)["t1_2026-12-08"].respostas, 3);
});

test("revisar: às vezes + não passa de metade", () => {
  assert.equal(precisaRevisar({ bem: 2, asvezes: 1, nao: 2 }), true);
  assert.equal(precisaRevisar({ bem: 3, asvezes: 1, nao: 1 }), false);
  assert.equal(precisaRevisar({ bem: 1, asvezes: 0, nao: 1 }), false);
});

test("painel aberto desde ontem: avaliação de 'amanhã' fica para depois, não é apagada", () => {
  const d = base();
  const r = juntarAvaliacoesAula(d, [ped("a1", "2026-12-15", { R: "bem" }), ped("a2", "2026-12-08", { R: "bem" })], HOJE);
  assert.deepEqual(r.apagar, ["a2_t1_2026-12-08"]);
  assert.equal(d.avaliacoesAula.length, 1);
});

test("técnica marcada por um aluno só também aparece", () => {
  const d = base();
  juntarAvaliacoesAula(d, [ped("a1", "2026-12-08", { Raspagem: "bem", Berimbolo: "nao" }), ped("a2", "2026-12-08", { Raspagem: "bem" }), ped("a3", "2026-12-08", { Raspagem: "nao" })], HOJE);
  const f = feedbackDoProfessor(d, "p1", HOJE)["t1_2026-12-08"];
  assert.deepEqual(f.tecnicas.map(t => t.nome), ["Raspagem", "Berimbolo"]);
  assert.ok(!JSON.stringify(f).includes("a1"), "sem quem respondeu");
});
