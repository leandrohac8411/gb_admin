// Início › Fique de olho: só o que pede atenção agora, do mais urgente ao menos, cada um levando à tela certa.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fiqueDeOlho } from "../js/logica/rotina.js";

const HOJE = "2026-12-16"; // quarta
const base = () => ({
  alunos: [
    { id: "a1", nome: "Ana Exemplo", status: "ativo", categoria: "adulto", nascimento: "1990-12-18", desde: "2026-01-01", faixa: "branca", graus: 0, ultimaGraduacao: "2026-12-01" },
    { id: "a2", nome: "Bruno Exemplo", status: "ativo", categoria: "adulto", nascimento: "1990-05-01", desde: "2026-01-01", faixa: "branca", graus: 0, ultimaGraduacao: "2026-12-01" },
    { id: "a3", nome: "Caio Exemplo", status: "trancado", categoria: "adulto", nascimento: "1990-12-17", desde: "2026-01-01" }
  ],
  turmas: [{ id: "t1", diaSemana: 3, horario: "07:00", programa: "GB1", categoria: "adulto", professorId: "p1" },
    { id: "t2", diaSemana: 3, horario: "20:00", programa: "GB2", categoria: "adulto", professorId: null }],
  checkins: [{ id: "c1", alunoId: "a1", turmaId: "t1", data: "2026-12-14" }, { id: "c2", alunoId: "a2", turmaId: "t1", data: "2026-12-16" }],
  mensalidades: [{ id: "m1", alunoId: "a2", competencia: "2026-12", vencimento: "2026-12-10", valor: 180, pagoEm: null },
    { id: "m2", alunoId: "a1", competencia: "2026-12", vencimento: "2026-12-10", valor: 180, pagoEm: "2026-12-09" }],
  prospects: [{ id: "r1", nome: "Duda Exemplo", etapa: "experimental", experimental: { data: "2026-12-17", turmaId: "t1" }, criadoEm: "2026-12-15" },
    { id: "r2", nome: "Edu Exemplo", etapa: "novo", criadoEm: "2026-12-10" }, { id: "r3", nome: "Fê Exemplo", etapa: "novo", criadoEm: "2026-12-15" }],
  contratos: [{ id: "k1", alunoId: "a1", status: "pendente" }, { id: "k2", alunoId: "a2", status: "assinado" }],
  acompanhamentos: [], aulasDadas: [], graduacoes: [], eventos: [], convidados: [], config: {}
});

test("traz só o que tem pendência, na ordem de urgência, com a tela de cada um", () => {
  const l = fiqueDeOlho(base(), HOJE, "21:00");
  assert.deepEqual(l.map(x => [x.id, x.n, x.rota]), [
    ["presencas", 1, "checkins"], ["experimental", 1, "prospects"], ["prospects", 1, "prospects"],
    ["aniversarios", 1, "alunos"], ["semProfessor", 1, "escala"], ["contratos", 1, "contratos"], ["notas", 1, "financeiro"]
  ]);
});

test("textos naturais, com nome quando é um só", () => {
  const l = Object.fromEntries(fiqueDeOlho(base(), HOJE, "21:00").map(x => [x.id, x]));
  assert.equal(l.presencas.titulo, "1 aula de hoje sem presença lançada");
  assert.equal(l.experimental.quando, "Amanhã");
  assert.equal(l.experimental.titulo, "Aula experimental: Duda Exemplo, às 07h00");
  assert.equal(l.aniversarios.titulo, "Aniversário: Ana Exemplo, na sexta");
  assert.equal(l.semProfessor.titulo, "1 aula sem professor na escala");
});

test("aula que ainda não começou não cobra presença; tudo em dia devolve lista vazia", () => {
  assert.equal(fiqueDeOlho(base(), HOJE, "06:00").some(x => x.id === "presencas"), false);
  const d = base();
  d.prospects = []; d.contratos = []; d.mensalidades = []; d.alunos = d.alunos.map(a => ({ ...a, nascimento: "1990-05-01" }));
  d.turmas = [{ ...d.turmas[0] }];
  assert.deepEqual(fiqueDeOlho(d, HOJE, "21:00").map(x => x.id), []);
});

test("sem foto do rosto só no painel (com os rostos carregados)", () => {
  const d = base();
  d.rostos = new Map([["a1", { descritores: [[0]] }]]);
  const r = fiqueDeOlho(d, HOJE, "21:00").find(x => x.id === "semRosto");
  assert.equal(r.n, 1);
  assert.equal(r.titulo, "1 aluno sem foto do rosto");
});
