// Relatórios clicáveis: quem treinou em cada dia/horário, quem mais treina em cada faixa, sumidos e novos.
import { test } from "node:test";
import assert from "node:assert/strict";
import { quemTreinou, treinoPorFaixa, sumidos, novosComTreino } from "../js/logica/relatorios.js";

const HOJE = "2026-12-16"; // quarta
const alunos = [
  { id: "a1", nome: "Ana", faixa: "azul", status: "ativo", desde: "2026-11-01" },
  { id: "a2", nome: "Beto", faixa: "azul", status: "ativo", desde: "2024-01-01" },
  { id: "a3", nome: "Caio", faixa: "branca", status: "ativo", desde: "2025-01-01" },
  { id: "a4", nome: "Duda", faixa: "branca", status: "trancado", desde: "2025-01-01" }
];
const ck = (alunoId, data, turmaId = "t19") => ({ alunoId, data, turmaId });
const checkins = [ck("a1", "2026-12-15"), ck("a1", "2026-12-14"), ck("a1", "2026-12-08", "t7"), ck("a2", "2026-12-14"), ck("a3", "2026-11-20"), ck("a4", "2026-12-15"), ck("a1", "2026-10-01")];
const turmas = [{ id: "t19", horario: "19:00" }, { id: "t7", horario: "07:00" }];

test("quemTreinou: por dia da semana e por horário, mais presenças primeiro, só a janela de 30 dias", () => {
  const seg = quemTreinou(checkins, alunos, HOJE, c => new Date(c.data + "T12:00").getDay() === 1);
  assert.deepEqual(seg.map(x => [x.aluno.nome, x.n]), [["Ana", 1], ["Beto", 1]]);
  const ter = quemTreinou(checkins, alunos, HOJE, c => new Date(c.data + "T12:00").getDay() === 2);
  assert.deepEqual(ter.map(x => [x.aluno.nome, x.n]), [["Ana", 2], ["Duda", 1]]);
  const h7 = quemTreinou(checkins, alunos, HOJE, c => c.turmaId === "t7");
  assert.deepEqual(h7.map(x => x.aluno.nome), ["Ana"]);
});

test("treinoPorFaixa: ativos de cada faixa, quantos treinaram e a lista do que mais treina ao que não veio", () => {
  const f = treinoPorFaixa(alunos.filter(a => a.status === "ativo"), checkins, HOJE, ["branca", "azul", "roxa"]);
  assert.deepEqual(f.map(x => [x.faixa, x.ativos, x.treinando]), [["branca", 1, 1], ["azul", 2, 2], ["roxa", 0, 0]]);
  assert.deepEqual(f[1].alunos.map(x => [x.aluno.nome, x.n]), [["Ana", 3], ["Beto", 1]]);
});

test("sumidos: ativo sem treinar há 14 dias ou mais (ou nunca), quem sumiu há mais tempo primeiro", () => {
  const s = sumidos(alunos, checkins, HOJE, 14);
  assert.deepEqual(s.map(x => [x.aluno.nome, x.dias]), [["Caio", 26]]);
});

test("novosComTreino: entraram nos últimos 90 dias, com as aulas que já fizeram", () => {
  assert.deepEqual(novosComTreino(alunos, checkins, HOJE).map(x => [x.aluno.nome, x.n]), [["Ana", 3]]);
});
