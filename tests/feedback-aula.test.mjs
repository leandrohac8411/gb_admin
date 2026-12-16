import { test } from "node:test";
import assert from "node:assert/strict";
import { avaliacaoDaAula, juntarAvaliacoesAula, feedbackDoProfessor, precisaRevisar, avaliacoesAEnviar, notaDaAula, NOTAS, MOTIVOS_DIFICIL,
  MIN_RESPOSTAS, DIAS_FEEDBACK } from "../js/logica/feedback-aula.js";

const HOJE = "2026-12-08"; // terça
const base = () => ({
  professores: [{ id: "p1", nome: "Rafael" }, { id: "p2", nome: "Camila" }],
  turmas: [{ id: "t1", diaSemana: 2, horario: "19:00", programa: "GB1", professorId: "p1" }],
  alunos: [{ id: "a1", nome: "Ana" }, { id: "a2", nome: "Beto" }, { id: "a3", nome: "Caio" }],
  aulasDadas: [], avaliacoesAula: []
});
const ped = (alunoId, data, tecnicas, nota = null, extra = {}, turmaId = "t1") =>
  ({ id: `${alunoId}_${turmaId}_${data}`, alunoId, turmaId, data, tecnicas, nota, dificil: [], comentario: "", ...extra });
const VAZIA = { tecnicas: {}, nota: null, dificil: [], comentario: "" };

test("constantes do desenho", () => {
  assert.equal(MIN_RESPOSTAS, 1); assert.equal(DIAS_FEEDBACK, 90);
  assert.deepEqual(NOTAS.map(n => n.valor), [1, 2, 3, 4, 5]);
  assert.deepEqual(NOTAS.map(n => n.nome), ["Muito difícil", "Difícil", "Médio", "Tranquila", "Muito tranquila"]);
  assert.deepEqual(MOTIVOS_DIFICIL, ["Ritmo rápido", "Explicação", "Condicionamento", "Parceiro de treino"]);
});

test("nota da aula: a nova (5 = tranquila) ou a antiga convertida (6 - dificuldade)", () => {
  assert.equal(notaDaAula({ nota: 2 }), 2);
  assert.equal(notaDaAula({ dificuldade: 1 }), 5);
  assert.equal(notaDaAula({ dificuldade: 3 }), 3);
  assert.equal(notaDaAula({ dificuldade: 5 }), 1);
  assert.equal(notaDaAula({ nota: 4, dificuldade: 5 }), 4, "a nova vale mais");
  assert.equal(notaDaAula({}), null);
  assert.equal(notaDaAula({ nota: 9 }), null);
});

test("avaliacaoDaAula: técnicas com resultado, nota, difícil só com nota até 3, comentário", () => {
  assert.deepEqual(avaliacaoDaAula({ tecnicas: [{ nome: "Raspagem", resultado: "bem" }, { nome: "X", resultado: null }], nota: 2,
    dificil: ["Raspagem", "Ritmo rápido"], comentario: "  não entendi a pegada  " }),
    { tecnicas: { Raspagem: "bem" }, nota: 2, dificil: ["Raspagem", "Ritmo rápido"], comentario: "não entendi a pegada" });
  assert.deepEqual(avaliacaoDaAula({ nota: 4, dificil: ["Ritmo rápido"] }).dificil, [], "nota 4: nada difícil");
  assert.equal(avaliacaoDaAula({ dificuldade: 5 }).nota, 1, "aula antiga com rosto");
  const muitas = Array.from({ length: 25 }, (_, i) => ({ nome: `T${i}`, resultado: "nao" }));
  assert.equal(Object.keys(avaliacaoDaAula({ tecnicas: muitas }).tecnicas).length, 20);
  assert.equal(avaliacaoDaAula({ nota: 1, dificil: Array.from({ length: 20 }, (_, i) => `M${i}`) }).dificil.length, 12);
  assert.equal(avaliacaoDaAula({ comentario: "x".repeat(400) }).comentario.length, 280);
  assert.deepEqual(avaliacaoDaAula({}), VAZIA);
});

test("juntar: entra, substitui, vazio remove, apaga todos os pedidos", () => {
  const d = base();
  let r = juntarAvaliacoesAula(d, [ped("a1", "2026-12-08", { Raspagem: "bem" }, 3, { dificil: ["Explicação"], comentario: "rápido demais" })], HOJE);
  assert.equal(r.mudou, true); assert.deepEqual(r.apagar, ["a1_t1_2026-12-08"]);
  assert.deepEqual(d.avaliacoesAula, [{ id: "t1_2026-12-08_a1", turmaId: "t1", data: "2026-12-08", alunoId: "a1",
    tecnicas: { Raspagem: "bem" }, nota: 3, dificil: ["Explicação"], comentario: "rápido demais" }]);
  juntarAvaliacoesAula(d, [ped("a1", "2026-12-08", { Raspagem: "nao" }, 1)], HOJE);
  assert.equal(d.avaliacoesAula.length, 1); assert.deepEqual(d.avaliacoesAula[0].tecnicas, { Raspagem: "nao" });
  r = juntarAvaliacoesAula(d, [ped("a1", "2026-12-08", {})], HOJE);
  assert.equal(r.mudou, true); assert.equal(d.avaliacoesAula.length, 0);
  juntarAvaliacoesAula(d, [ped("a2", "2026-12-08", {}, null, { comentario: "só comentário" })], HOJE);
  assert.equal(d.avaliacoesAula.length, 1, "só o comentário já conta");
});

test("juntar: pedido estranho é ignorado e apagado (o de data futura fica)", () => {
  const d = base();
  const ruins = [ped("a1", "2026-12-08", { R: "bem" }, null, {}, "tx"), ped("zz", "2026-12-08", { R: "bem" }), ped("a1", "2026-12-08", { R: "talvez" }),
    ped("a2", "2026-12-08", { R: "bem" }, 7), ped("a1", "2026-12-15", { R: "bem" }), ped("a1", "2026-09-08", { R: "bem" }),
    ped("a1", "2026-12-07", { R: "bem" }), ped("a3", "2026-12-08", Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`T${i}`, "bem"]))),
    ped("a2", "2026-12-08", {}, 2, { dificil: ["x".repeat(81)] }), ped("a2", "2026-12-08", {}, 2, { dificil: "Ritmo" }),
    ped("a3", "2026-12-08", {}, 2, { comentario: "x".repeat(281) })];
  const r = juntarAvaliacoesAula(d, ruins, HOJE);
  assert.equal(r.mudou, false); assert.equal(d.avaliacoesAula.length, 0); assert.equal(r.apagar.length, ruins.length - 1, "o de data futura fica");
});

test("juntar: poda o que passou de 90 dias", () => {
  const d = base();
  d.avaliacoesAula = [{ id: "t1_2026-09-01_a1", turmaId: "t1", data: "2026-09-01", alunoId: "a1", tecnicas: { R: "bem" }, nota: null, dificil: [], comentario: "" }];
  const r = juntarAvaliacoesAula(d, [], HOJE);
  assert.equal(r.mudou, true); assert.equal(d.avaliacoesAula.length, 0);
});

test("feedback: notas de 1 a 5, média, o que foi difícil e comentários (sem quem)", () => {
  const d = base();
  assert.deepEqual(feedbackDoProfessor(d, "p1", HOJE), {}, "sem avaliação, nada");
  juntarAvaliacoesAula(d, [
    ped("a1", "2026-12-08", { Raspagem: "bem" }, 2, { dificil: ["Raspagem", "Ritmo rápido"], comentario: "Zeca: pegada confusa" }),
    ped("a2", "2026-12-08", { Raspagem: "nao", Passagem: "asvezes" }, 3, { dificil: ["Ritmo rápido"], comentario: "Abrir mais a guarda" }),
    ped("a3", "2026-12-08", {}, 5)], HOJE);
  const f = feedbackDoProfessor(d, "p1", HOJE)["t1_2026-12-08"];
  assert.deepEqual(f, { respostas: 3,
    tecnicas: [{ nome: "Raspagem", bem: 1, asvezes: 0, nao: 1 }, { nome: "Passagem", bem: 0, asvezes: 1, nao: 0 }],
    notas: { 1: 0, 2: 1, 3: 1, 4: 0, 5: 1 }, media: 3.3,
    dificil: [{ nome: "Ritmo rápido", n: 2 }, { nome: "Raspagem", n: 1 }],
    comentarios: ["Abrir mais a guarda", "Zeca: pegada confusa"] });
  assert.ok(!JSON.stringify(f).includes("a1"));
  assert.deepEqual(feedbackDoProfessor(d, "p2", HOJE), {});
});

test("feedback: avaliação guardada no formato antigo (dificuldade) vira nota", () => {
  const d = base();
  d.avaliacoesAula = [{ id: "t1_2026-12-08_a1", turmaId: "t1", data: "2026-12-08", alunoId: "a1", tecnicas: {}, dificuldade: 5 }];
  const f = feedbackDoProfessor(d, "p1", HOJE)["t1_2026-12-08"];
  assert.deepEqual(f.notas, { 1: 1, 2: 0, 3: 0, 4: 0, 5: 0 }); assert.equal(f.media, 1);
  assert.deepEqual(f.dificil, []); assert.deepEqual(f.comentarios, []);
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

test("avaliações a enviar: as do diário (90 dias) que ainda não foram, ou que mudaram", () => {
  const aulas = [
    { id: "t1_2026-12-08", turmaId: "t1", data: "2026-12-08", tecnicas: [{ nome: "R", resultado: "nao" }], dificuldade: 3 },
    { id: "t1_2026-12-01", turmaId: "t1", data: "2026-12-01", comentario: "boa aula" },
    { id: "t1_2026-11-24", turmaId: "t1", data: "2026-11-24", aprendi: "só anotação" },
    { id: "t1_2026-08-01", turmaId: "t1", data: "2026-08-01", tecnicas: [{ nome: "R", resultado: "bem" }] },
    { id: "x_2026-12-09", data: "2026-12-09", tecnicas: [{ nome: "R", resultado: "bem" }] }];
  const lista = avaliacoesAEnviar(aulas, {}, HOJE);
  assert.deepEqual(lista.map(x => x.id), ["t1_2026-12-08", "t1_2026-12-01"]);
  assert.deepEqual(lista[0].avaliacao, { tecnicas: { R: "nao" }, nota: 3, dificil: [], comentario: "" });
  assert.equal(lista[0].assinatura, JSON.stringify(lista[0].avaliacao));
  const enviadas = Object.fromEntries(lista.map(x => [x.id, x.assinatura]));
  assert.deepEqual(avaliacoesAEnviar(aulas, enviadas, HOJE), [], "já enviadas: nada");
  aulas[0].nota = 1;
  assert.deepEqual(avaliacoesAEnviar(aulas, enviadas, HOJE).map(x => x.id), ["t1_2026-12-08"], "mudou: manda de novo");
});

const fakeEnviador = async (opcoes = {}) => {
  const { criarEnviador } = await import("../js/logica/feedback-aula.js");
  const banco = {}, enviados = [], esperas = [];
  const env = criarEnviador({
    hoje: () => HOJE, prazoMs: opcoes.prazoMs ?? 1000,
    ler: id => ({ ...(banco[id] || {}) }), gravar: (id, e) => { banco[id] = { ...e }; },
    enviar: (alunoId, turmaId, data, av) => {
      enviados.push({ alunoId, turmaId, data, av });
      if (opcoes.falhar?.(turmaId, data)) return Promise.reject(Object.assign(new Error("x"), { code: "permission-denied" }));
      if (opcoes.segurar) return new Promise(ok => esperas.push(ok));
      return Promise.resolve();
    }
  });
  return { env, banco, enviados, esperas };
};
const aula = (data, nota, extra = {}) => ({ id: `t1_${data}`, turmaId: "t1", data, nota, ...extra });

test("enviador: manda o que falta e guarda o que foi", async () => {
  const { env, banco, enviados } = await fakeEnviador();
  await env.sincronizar("a1", [aula("2026-12-08", 2)]);
  assert.equal(enviados.length, 1); assert.equal(enviados[0].alunoId, "a1");
  assert.ok(banco.a1["t1_2026-12-08"]);
  await env.sincronizar("a1", [aula("2026-12-08", 2)]);
  assert.equal(enviados.length, 1, "não manda de novo");
});

test("enviador: mudança durante um envio roda de novo no fim, com a lista nova", async () => {
  const { env, enviados, esperas } = await fakeEnviador({ segurar: true });
  const p1 = env.sincronizar("a1", [aula("2026-12-08", 2)]);
  const p2 = env.sincronizar("a1", [aula("2026-12-08", 5)]);
  await new Promise(r => setTimeout(r, 0)); esperas.shift()();
  await new Promise(r => setTimeout(r, 0)); esperas.shift()();
  await Promise.all([p1, p2]);
  assert.deepEqual(enviados.map(x => x.av.nota), [2, 5]);
});

test("enviador: troca de conta não mistura alunos", async () => {
  const { env, enviados, esperas } = await fakeEnviador({ segurar: true });
  const p1 = env.sincronizar("a1", [aula("2026-12-08", 2), aula("2026-12-01", 3)]);
  const p2 = env.sincronizar("b9", [aula("2026-12-08", 4)]);
  for (let i = 0; i < 3; i++) { await new Promise(r => setTimeout(r, 0)); esperas.shift()?.(); }
  await Promise.all([p1, p2]);
  assert.deepEqual(enviados.map(x => `${x.alunoId}:${x.av.nota}`), ["a1:2", "a1:3", "b9:4"]);
});

test("enviador: envio que não responde no prazo não trava os próximos", async () => {
  const { env, enviados } = await fakeEnviador({ segurar: true, prazoMs: 5 });
  await env.sincronizar("a1", [aula("2026-12-08", 2)]);
  await env.sincronizar("a1", [aula("2026-12-08", 2)]);
  assert.equal(enviados.length, 2, "sem confirmação: tenta de novo na próxima");
});

test("enviador: retirar manda vazio e, se falhar, tenta de novo depois", async () => {
  let falha = true;
  const { env, banco, enviados } = await fakeEnviador({ falhar: () => falha });
  banco.a1 = { "t1_2026-12-08": "x" };
  await env.retirar("a1", "t1_2026-12-08");
  assert.equal(banco.a1["t1_2026-12-08"], "RETIRAR");
  falha = false;
  await env.sincronizar("a1", []);
  assert.deepEqual(enviados.at(-1).av, { tecnicas: {}, nota: null, dificil: [], comentario: "" });
  assert.equal(banco.a1["t1_2026-12-08"], undefined);
});

test("juntar: pedido antigo (dificuldade, sem nota) vira nota em vez de sumir", () => {
  const d = base();
  juntarAvaliacoesAula(d, [{ id: "a1_t1_2026-12-08", alunoId: "a1", turmaId: "t1", data: "2026-12-08", tecnicas: {}, dificuldade: 5 }], HOJE);
  assert.equal(d.avaliacoesAula.length, 1); assert.equal(d.avaliacoesAula[0].nota, 1);
});

test("difícil: só o que ainda é opção na tela", () => {
  assert.deepEqual(avaliacaoDaAula({ nota: 2, dificil: ["Ritmo rápido", "Técnica que saiu"], tecnicas: [{ nome: "Raspagem", resultado: "nao" }] }, { opcoes: ["Raspagem", "Ritmo rápido"] }).dificil, ["Ritmo rápido"]);
});

test("feedback: traz a nota da aula anterior da mesma turma (para a seta de subiu/caiu)", () => {
  const d = base();
  d.avaliacoesAula = [
    { id: "t1_2026-12-01_a1", turmaId: "t1", data: "2026-12-01", alunoId: "a1", tecnicas: {}, nota: 3 },
    { id: "t1_2026-12-08_a1", turmaId: "t1", data: "2026-12-08", alunoId: "a1", tecnicas: {}, nota: 5 },
    { id: "t1_2026-12-08_a2", turmaId: "t1", data: "2026-12-08", alunoId: "a2", tecnicas: {}, nota: 4 }];
  const f = feedbackDoProfessor(d, "p1", HOJE);
  assert.equal(f["t1_2026-12-08"].anterior, 3);
  assert.equal("anterior" in f["t1_2026-12-01"], false, "primeira aula: sem comparação");
});
