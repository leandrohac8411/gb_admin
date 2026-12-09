import { test } from "node:test";
import assert from "node:assert/strict";
import { espelhoEquipe, espelhoProfessor, juntarEventosProfessor } from "../js/logica/portal-equipe.js";

const HOJE = "2026-12-08";
let n = 0;
const novoId = p => `${p}${++n}`;
const base = () => ({
  config: { academia: { nome: "GB" }, ancoras: [] }, cronograma: [], aulasDadas: [], convidados: [], checkins: [], despesas: [],
  professores: [{ id: "p1", nome: "Rafael", faixa: "preta", graus: 2, faixaDesde: "2020-03", nascimento: "1988-05-10", sexo: "M", peso: 82.5, telefone: "61 99999-0000", programas: ["GB1"], alunoId: "a1" },
    { id: "p2", nome: "Camila", faixa: "marrom", graus: 1, programas: ["GB1"] }],
  turmas: [], alunos: [{ id: "a1", nome: "Rafael", status: "ativo", categoria: "adulto" }],
  eventos: [
    { id: "e1", titulo: "Graduação de fim de ano", tipo: "Graduação", publico: "todos", data: "2026-12-20", hora: "10:00", local: "Tatame", vagas: 50, inscritos: ["a1"],
      detalhes: { a1: { medalha: "ouro" } } },
    { id: "e0", titulo: "Open antigo", tipo: "Campeonato", publico: "adulto", data: "2026-10-01", hora: "09:00", local: "Ginásio", vagas: 10, inscritos: ["a1"], detalhes: { a1: { medalha: "ouro", categoria: "Master 1" } } }]
});

test("perfil do professor: os dados pessoais vão só no espelho dele, não no da equipe", () => {
  const d = base(), eu = espelhoProfessor(d, d.professores[0], HOJE).perfil;
  assert.deepEqual([eu.faixa, eu.graus, eu.faixaDesde, eu.nascimento, eu.sexo, eu.peso, eu.telefone], ["preta", 2, "2020-03", "1988-05-10", "M", 82.5, "61 99999-0000"]);
  assert.deepEqual(eu.medalhas.map(m => m.titulo), ["Open antigo"]); // medalha da ficha de aluno dele
  const equipe = JSON.stringify(espelhoEquipe(d, HOJE).professores);
  assert.ok(!equipe.includes("1988") && !equipe.includes("99999") && !equipe.includes("82.5"));
});

test("eventos no espelho da equipe: só os próximos, com as vagas ocupadas, sem quem se inscreveu", () => {
  const ev = espelhoEquipe(base(), HOJE).eventos;
  assert.deepEqual(ev.map(e => [e.id, e.ocupadas, e.vagas]), [["e1", 1, 50]]);
  assert.ok(!JSON.stringify(ev).includes("a1"));
});

test("evento criado pelo professor entra nos eventos da academia, com o nome dele", () => {
  const d = base();
  const r = juntarEventosProfessor(d, [{ id: "x1", professorId: "p2", titulo: "Seminário de guarda", tipo: "Seminário", publico: "adulto", data: "2027-01-10", hora: "15:00", local: "Tatame", vagas: 20, descricao: "Com a Camila" },
    { id: "x2", professorId: "p9", titulo: "De quem saiu", tipo: "Seminário", publico: "todos", data: "2027-01-10", hora: "15:00", local: "", vagas: 5, descricao: "" },
    { id: "x3", professorId: "p2", titulo: "Data ruim", tipo: "Seminário", publico: "todos", data: "ontem", hora: "15:00", local: "", vagas: 5, descricao: "" }], novoId);
  assert.equal(r.mudou, true);
  assert.deepEqual(r.apagar, ["x1", "x2", "x3"]);
  const novo = d.eventos.find(e => e.titulo === "Seminário de guarda");
  assert.deepEqual([novo.tipo, novo.publico, novo.vagas, novo.criadoPor, novo.inscritos.length, novo.pago], ["Seminário", "adulto", 20, "p2", 0, false]);
  assert.equal(d.eventos.length, 3);
});

test("professor participa do evento: entra na lista de professores, sem ocupar vaga de aluno", async () => {
  const { juntarParticipacaoProfessor } = await import("../js/logica/portal-equipe.js");
  const d = base();
  const r = juntarParticipacaoProfessor(d, [
    { id: "p1_e1", professorId: "p1", eventoId: "e1", quer: true },
    { id: "p2_e1", professorId: "p2", eventoId: "e1", quer: true },
    { id: "p2_e0", professorId: "p2", eventoId: "e0", quer: true }, // evento já passou
    { id: "p9_e1", professorId: "p9", eventoId: "e1", quer: true }], HOJE);
  const e1 = d.eventos.find(e => e.id === "e1");
  assert.equal(r.mudou, true);
  assert.deepEqual(e1.professores, ["p1", "p2"]);
  assert.deepEqual(e1.inscritos, ["a1"]);
  assert.ok(!d.eventos.find(e => e.id === "e0").professores);
  assert.deepEqual(r.apagar, ["p1_e1", "p2_e1", "p2_e0", "p9_e1"]);
  juntarParticipacaoProfessor(d, [{ id: "x", professorId: "p1", eventoId: "e1", quer: false }], HOJE);
  assert.deepEqual(e1.professores, ["p2"]);
  assert.deepEqual(espelhoEquipe(d, HOJE).eventos[0].professores, ["p2"]);
});

test("painel junta as avaliações da aula como os outros pedidos do portal", async () => {
  const { readFileSync } = await import("node:fs");
  const s = readFileSync("js/logica/portal-sincronia.js", "utf8"), p = readFileSync("js/nuvem/portal.js", "utf8"), t = readFileSync("js/telas/index.js", "utf8");
  assert.match(s, /tipo === "avaliacao" \? juntarAvaliacoesAula\(store\.dados, pedidos, hoje\)/);
  assert.match(s, /tipo === "avaliacao" \? nuvem\.apagarAvaliacoesAula\(r\.apagar\)/);
  assert.match(s, /ouvirAvaliacoesAula: aoMudar => ouvir\(nuvem\.ouvirAvaliacoesAula, "avaliacao", aoMudar\)/);
  assert.match(s, /nuvem\.avaliacoesAulaPendentes\(\)\.then\(l => juntarEquipe\("avaliacao", l\)\)/);
  assert.match(p, /export const avaliacoesAulaPendentes = /);
  assert.match(p, /export const apagarAvaliacoesAula = ids => apagarDe\("avaliacoesAula", ids\)/);
  assert.match(p, /export const ouvirAvaliacoesAula = cb => onSnapshot\(collection\(db, \.\.\.caminho\("avaliacoesAula"\)\)/);
  assert.match(t, /store\.pararAvaliacoesAula = portal\.ouvirAvaliacoesAula\(/);
});
