import { test } from "node:test";
import assert from "node:assert/strict";
import { fonteDoPainel, aprendizadosDaFoto } from "../js/logica/fonte-foto.js";

const store = () => {
  let n = 0, salvou = 0;
  const dados = {
    alunos: [{ id: "a1", nome: "Ana", status: "ativo" }], professores: [{ id: "p1", nome: "Rafael" }],
    turmas: [{ id: "t1", diaSemana: 6, horario: "10:00", professorId: "p1" }], checkins: [], convidados: [],
    prospects: [{ id: "r1", nome: "Patrícia", etapa: "experimental", experimental: { turmaId: "t1", data: "2026-12-12" } },
      { id: "r2", nome: "Outra aula", etapa: "experimental", experimental: { turmaId: "t1", data: "2026-12-19" } },
      { id: "r3", nome: "Já virou", etapa: "matriculado", experimental: { turmaId: "t1", data: "2026-12-12" } }],
    rostos: new Map()
  };
  const s = { modo: "painel", dados, novoId: p => `${p}${++n}`, salvar: () => { salvou++; return true; }, salvou: () => salvou };
  return s;
};

test("fonte do painel: os experimentais aptos (14 dias), não só o do dia marcado", () => {
  const s = store();
  const f = fonteDoPainel(s, s.dados.turmas[0], "2026-12-12");
  assert.deepEqual(f.prospectsDaAula, [{ id: "r1", nome: "Patrícia" }, { id: "r2", nome: "Outra aula" }]);
  s.dados.convidados.push({ nome: "Patrícia", prospectId: "r1", turmaId: "t1", data: "2026-11-20" });
  assert.deepEqual(fonteDoPainel(s, s.dados.turmas[0], "2026-12-12").prospectsDaAula, [{ id: "r2", nome: "Outra aula" }]);
});

test("registrar: presenças sem duplicar, convidados e salva uma vez", () => {
  const s = store();
  const f = fonteDoPainel(s, s.dados.turmas[0], "2026-12-12");
  assert.equal(f.registrar({ lancar: [{ alunoId: "a1", origem: "rosto" }, { alunoId: "a1", origem: "foto" }], convidados: [{ nome: "João" }] }), true);
  assert.equal(s.dados.checkins.length, 1);
  assert.equal(s.dados.checkins[0].hora, "10:00");
  assert.equal(s.dados.convidados.length, 1);
  assert.equal(s.salvou(), 1);
});

test("aprender: só rosto com consentimento, que não foi reconhecido de cara, e nunca de convidado", () => {
  const rostos = new Map([["a1", { descritores: [[1]], mini: "m", consentimento: { em: 1 } }], ["a2", { descritores: [[1]], mini: "m" }]]);
  const escolhas = [{ alunoId: "a1", marcado: true, estado: "duvida", sugerido: "" }, { alunoId: "a2", marcado: true, estado: "duvida" }, { alunoId: "", convidado: { nome: "João" } }];
  const l = aprendizadosDaFoto({ rostos, professores: [] }, escolhas, { rostos: [{ descritor: new Array(128).fill(0.1) }, { descritor: [0] }, { descritor: [0] }] });
  assert.deepEqual(l.map(x => x.id), ["a1"]);
  assert.equal(l[0].dados.mini, "m");
});

// ---------- /professor: a fonte monta com os espelhos e manda pedidos ----------
import { fonteDoProfessor } from "../js/logica/fonte-foto.js";

const estadoProf = () => ({
  eu: { id: "p1", nome: "Rafael" },
  alunos: { a1: { nome: "Ana", status: "ativo", categoria: "adulto" }, a2: { nome: "Bia", status: "ativo", categoria: "adulto" } },
  equipe: { professores: { p1: { nome: "Rafael" }, p2: { nome: "Léo" } }, turmas: { t1: { diaSemana: 6, horario: "10:00", programa: "GB1" } }, convidados: ["Carlos"] },
  espelho: { presencas: { "t1_2026-12-05": ["a1"] } },
  pedidos: [{ id: "t1_2026-12-12", alunoIds: ["a2"], convidados: [{ nome: "Carlos" }] }]
});

test("fonte do professor: alunos, check-ins do espelho e dos pedidos, nomes de convidados", () => {
  const f = fonteDoProfessor(estadoProf(), { id: "t1" }, "2026-12-12", { rostos: new Map() });
  assert.deepEqual(f.alunos.map(a => a.id), ["a1", "a2"]);
  assert.deepEqual(f.professores.map(p => p.id), ["p1", "p2"]);
  assert.ok(f.checkins.some(c => c.alunoId === "a1" && c.turmaId === "t1" && c.data === "2026-12-05"));
  assert.ok(f.checkins.some(c => c.alunoId === "a2" && c.turmaId === "t1" && c.data === "2026-12-12"));
  assert.deepEqual(f.nomesConvidados, ["Carlos"]);
  assert.equal(f.professorId, "p1");
  assert.equal(f.turmas[0].id, "t1");
});

test("fonte do professor: registrar junta com o pedido ainda não juntado (não apaga quem já foi)", async () => {
  let enviado = null;
  const f = fonteDoProfessor(estadoProf(), { id: "t1" }, "2026-12-12", { rostos: new Map(), enviarPresenca: x => { enviado = x; return Promise.resolve(); } });
  assert.equal(await f.registrar({ lancar: [{ alunoId: "a1", origem: "rosto" }], convidados: [{ nome: "Dani" }, { nome: "carlos" }] }), true);
  assert.deepEqual(enviado.alunoIds.sort(), ["a1", "a2"]);
  assert.deepEqual(enviado.convidados.map(c => c.nome), ["Carlos", "Dani"]);
  assert.equal(enviado.professorId, "p1");
  assert.equal(enviado.turmaId, "t1");
});

test("fonte do professor: falha ao enviar devolve false", async () => {
  const f = fonteDoProfessor(estadoProf(), { id: "t1" }, "2026-12-12", { rostos: new Map(), enviarPresenca: () => Promise.reject(new Error("x")) });
  assert.equal(await f.registrar({ lancar: [{ alunoId: "a1", origem: "foto" }], convidados: [] }), false);
});

test("fonte do professor: só aprende rosto de aluno dele (professor não, a regra recusa)", async () => {
  const gravados = [];
  const f = fonteDoProfessor(estadoProf(), { id: "t1" }, "2026-12-12", { rostos: new Map(), salvarRosto: (id) => { gravados.push(id); return Promise.resolve(); } });
  await f.aprender([{ id: "a1", dados: {} }, { id: "p2", dados: {} }]);
  assert.deepEqual(gravados, ["a1"]);
});
