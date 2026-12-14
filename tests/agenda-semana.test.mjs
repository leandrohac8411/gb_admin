// Agenda do professor com a faixa da semana no topo: passado (90 dias) e futuro (28 dias) numa tela só.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { montarEstadoProfessor, faixaDaSemana, aulasDoDia } from "../js/logica/portal-professor.js";

const HOJE = "2026-12-08"; // terça
const equipe = () => ({
  professores: { p1: { nome: "Rafael", programas: ["GB1", "GB2"] }, p2: { nome: "Camila", programas: ["GB1"] } },
  turmas: { t1: { diaSemana: 2, horario: "19:00", programa: "GB1", categoria: "adulto", professorId: "p1" },
    t0: { diaSemana: 2, horario: "07:00", programa: "GB1", categoria: "adulto", professorId: "p1" },
    t4: { diaSemana: 4, horario: "12:00", programa: "GB1", categoria: "adulto", professorId: "p2" } },
  escala: {}, cronograma: [], ancoras: [], academia: { nome: "GB" }, convidados: []
});
const estado = (trocas = []) => montarEstadoProfessor({ equipe: equipe(), espelho: { alunos: {}, presencas: {} }, trocas, assuntos: [], pedidos: [] }, "p1", HOJE, "12:00");

test("faixa: segunda a domingo, quantas aulas minhas em cada dia, hoje marcado", () => {
  const f = faixaDaSemana(estado(), HOJE, "2026-12-07");
  assert.deepEqual(f.dias.map(d => [d.data, d.aulas, d.hoje]), [
    ["2026-12-07", 0, false], ["2026-12-08", 2, true], ["2026-12-09", 0, false], ["2026-12-10", 0, false],
    ["2026-12-11", 0, false], ["2026-12-12", 0, false], ["2026-12-13", 0, false]]);
});

test("faixa: semana passada conta as aulas que já dei", () => {
  const f = faixaDaSemana(estado(), HOJE, "2026-11-30");
  assert.equal(f.dias.find(d => d.data === "2026-12-01").aulas, 2);
});

test("faixa: vai até 90 dias para trás e 28 para frente", () => {
  assert.equal(faixaDaSemana(estado(), HOJE, "2026-12-07").antes, true);
  assert.equal(faixaDaSemana(estado(), HOJE, "2026-09-07").antes, false); // 08/09 = 91 dias antes
  assert.equal(faixaDaSemana(estado(), HOJE, "2027-01-04").depois, false); // 05/01 = hoje + 28
  assert.equal(faixaDaSemana(estado(), HOJE, "2026-12-28").depois, true);
});

test("dia: minhas aulas em ordem de horário (passadas e futuras) e as em aberto que posso pegar", () => {
  assert.deepEqual(aulasDoDia(estado(), "2026-12-08").minhas.map(a => a.turmaId), ["t0", "t1"]);
  assert.deepEqual(aulasDoDia(estado(), "2026-12-01").minhas.map(a => a.turmaId), ["t0", "t1"]);
  const f = estado([{ id: "t4_2026-12-10", turmaId: "t4", data: "2026-12-10", de: "p2", para: null, em: 1 }]);
  const d = aulasDoDia(f, "2026-12-10");
  assert.deepEqual([d.minhas.length, d.abertas.map(a => a.id)], [0, ["t4_2026-12-10"]]);
});

test("tela: faixa da semana, cards do Início e o texto das avaliações", async () => {
  const s = await readFile(new URL("../js/professor/telas/agenda.js", import.meta.url), "utf8");
  for (const t of ["faixaDaSemana", "pp-ag-linha", "Sem aula sua neste dia", 'aria-label="Semana anterior"', "Em andamento"]) assert.ok(s.includes(t), t);
  assert.doesNotMatch(s, /data-passar=/);
  // A Agenda é para consultar e se programar: sem cronômetro e sem os botões do card do Início.
  assert.doesNotMatch(s, /cronometro|Cronômetro|cardDaAula/);
  const ini = await readFile(new URL("../js/professor/telas/inicio.js", import.meta.url), "utf8");
  assert.match(ini, /heroDaProxima\(/);
});

test("agenda: aula que ainda vai acontecer tem Opções (editar, assunto extra, passar), a mesma folha da tela da aula", async () => {
  const ag = await readFile(new URL("../js/professor/telas/agenda.js", import.meta.url), "utf8");
  assert.match(ag, /opcoesDaAula\(ctx, /);
  assert.match(ag, /data-opcoes=/);
  const aula = await readFile(new URL("../js/professor/telas/aula.js", import.meta.url), "utf8");
  assert.match(aula, /opcoesDaAula\(ctx, aula\)/);
  const comum = await readFile(new URL("../js/professor/telas/comum.js", import.meta.url), "utf8");
  for (const t of ["Editar aula", "Assunto extra", "Passar aula"]) assert.ok(comum.includes(`<b>${t}</b>`), t);
});

test("mês: grade de segunda a domingo, dias fora do alcance travados, setas até o limite", async () => {
  const { mesDaAgenda } = await import("../js/logica/portal-professor.js");
  const m = mesDaAgenda(estado(), HOJE, "2026-12");
  assert.equal(m.vazios, 1); // 01/12/2026 é terça
  assert.equal(m.dias.length, 31);
  assert.deepEqual(m.dias.find(d => d.data === "2026-12-01"), { data: "2026-12-01", aulas: 2, hoje: false, dentro: true });
  assert.equal(m.dias.find(d => d.data === "2026-12-08").hoje, true);
  assert.equal(m.antes, true);
  assert.equal(m.depois, true);
  const set = mesDaAgenda(estado(), HOJE, "2026-09");
  assert.equal(set.dias.find(d => d.data === "2026-09-09").dentro, true);   // 90 dias antes
  assert.equal(set.dias.find(d => d.data === "2026-09-08").dentro, false);
  assert.equal(set.antes, false);
  const jan = mesDaAgenda(estado(), HOJE, "2027-01");
  assert.equal(jan.dias.find(d => d.data === "2027-01-05").dentro, true);   // 28 dias à frente
  assert.equal(jan.dias.find(d => d.data === "2027-01-06").dentro, false);
  assert.equal(jan.depois, false);
});

test("tela: o nome do mês abre o mês inteiro", async () => {
  const s = await readFile(new URL("../js/professor/telas/agenda.js", import.meta.url), "utf8");
  for (const t of ["mesDaAgenda", 'id="pp-ver-mes"', "aria-expanded"]) assert.ok(s.includes(t), t);
});
