import { test } from "node:test";
import assert from "node:assert/strict";
import { montarEstadoProfessor } from "../js/logica/portal-professor.js";

const HOJE = "2026-12-08"; // terça
const equipe = () => ({
  professores: { p1: { nome: "Rafael", programas: ["GB1", "GB2"] }, p2: { nome: "Camila", programas: ["GB1", "GB2", "Kids"] }, p3: { nome: "Bruno", programas: ["Kids"] } },
  turmas: { t1: { diaSemana: 2, horario: "19:00", programa: "GB1", categoria: "adulto", professorId: "p1" },
    t0: { diaSemana: 2, horario: "07:00", programa: "GB1", categoria: "adulto", professorId: "p1" },
    t3: { diaSemana: 6, horario: "10:00", programa: "Kids", categoria: "kids", professorId: "p3" } },
  escala: {}, cronograma: [], ancoras: [], academia: { nome: "GB" }, convidados: []
});
const fontes = (extra = {}) => ({ equipe: equipe(), espelho: { alunos: {}, presencas: { "t1_2026-12-01": ["a1"] } }, trocas: [], assuntos: [], pedidos: [], ...extra });

test("minhas aulas: próximos 28 dias, sem as que já passaram", () => {
  const e = montarEstadoProfessor(fontes(), "p1", HOJE, "12:00");
  assert.equal(e.minhasAulas[0].id, "t0_2026-12-08");
  assert.ok(e.minhasAulas.every(a => a.data >= HOJE));
  assert.ok(e.minhasAulas.every(a => a.data <= "2027-01-05"));
  assert.equal(e.minhasAulas.filter(a => a.turmaId === "t1").length, 5); // 08, 15, 22, 29/12 e 05/01
});

test("troca para outro professor tira da minha agenda e põe na dele", () => {
  const f = fontes({ trocas: [{ id: "t1_2026-12-15", turmaId: "t1", data: "2026-12-15", de: "p1", para: "p2", em: 1 }] });
  assert.ok(!montarEstadoProfessor(f, "p1", HOJE).minhasAulas.some(a => a.id === "t1_2026-12-15"));
  assert.ok(montarEstadoProfessor(f, "p2", HOJE).minhasAulas.some(a => a.id === "t1_2026-12-15"));
});

test("aula em aberto aparece para quem pode dar, não para o professor só Kids", () => {
  const f = fontes({ trocas: [{ id: "t1_2026-12-15", turmaId: "t1", data: "2026-12-15", de: "p1", para: null, em: 1 }] });
  assert.deepEqual(montarEstadoProfessor(f, "p2", HOJE).abertas.map(a => a.id), ["t1_2026-12-15"]);
  assert.deepEqual(montarEstadoProfessor(f, "p3", HOJE).abertas, []);
  // quem passou também vê (pode pegar de volta)
  assert.deepEqual(montarEstadoProfessor(f, "p1", HOJE).abertas.map(a => a.id), ["t1_2026-12-15"]);
});

test("escala do painel vale quando não há troca; a troca vale por cima", () => {
  const f = fontes();
  f.equipe.escala = { "t1_2026-12-22": "p2" };
  assert.ok(montarEstadoProfessor(f, "p2", HOJE).minhasAulas.some(a => a.id === "t1_2026-12-22"));
  f.trocas = [{ id: "t1_2026-12-22", turmaId: "t1", data: "2026-12-22", de: "p2", para: "p1", em: 2 }];
  assert.ok(montarEstadoProfessor(f, "p1", HOJE).minhasAulas.some(a => a.id === "t1_2026-12-22"));
});

test("aula de hoje: a próxima pelo horário; depois da última, a mais recente", () => {
  assert.equal(montarEstadoProfessor(fontes(), "p1", HOJE, "06:00").aulaDeHoje.id, "t0_2026-12-08");
  assert.equal(montarEstadoProfessor(fontes(), "p1", HOJE, "12:00").aulaDeHoje.id, "t1_2026-12-08");
  assert.equal(montarEstadoProfessor(fontes(), "p1", HOJE, "22:00").aulaDeHoje.id, "t1_2026-12-08");
  assert.equal(montarEstadoProfessor(fontes(), "p3", HOJE, "12:00").aulaDeHoje, null);
});

test("presentes: espelho + pedido meu ainda não juntado, sem repetir", () => {
  const f = fontes({ pedidos: [{ id: "t1_2026-12-01", turmaId: "t1", data: "2026-12-01", alunoIds: ["a1", "a2"] }] });
  assert.deepEqual(montarEstadoProfessor(f, "p1", HOJE).presentes("t1", "2026-12-01").sort(), ["a1", "a2"]);
});

test("assunto da aula pelo id", () => {
  const f = fontes({ assuntos: [{ id: "t1_2026-12-15", texto: "Raspagem de gancho" }] });
  assert.equal(montarEstadoProfessor(f, "p1", HOJE).assunto("t1_2026-12-15"), "Raspagem de gancho");
});

test("plano do dia: o professor troca o conteúdo da grade só naquela aula", () => {
  const f = fontes({ assuntos: [
    { id: "t1_2026-12-15", texto: "", tema: "Raspagem de gancho", tecnicas: ["Gancho por dentro", "Drill em dupla"] },
    { id: "t1_2026-12-22", texto: "Só assunto" }] });
  const e = montarEstadoProfessor(f, "p1", HOJE);
  assert.deepEqual(e.planoDoDia("t1_2026-12-15"), { tema: "Raspagem de gancho", tecnicas: ["Gancho por dentro", "Drill em dupla"] });
  assert.equal(e.planoDoDia("t1_2026-12-22"), null);
  assert.equal(e.planoDoDia("t1_2026-12-29"), null);
  assert.equal(e.assunto("t1_2026-12-15"), "");
});

test("aulas anteriores: as minhas dos últimos 90 dias, da mais recente para a mais antiga", () => {
  const f = fontes({ equipe: { ...equipe(), escala: { "t1_2026-11-24": "p2" } } });
  const e = montarEstadoProfessor(f, "p1", HOJE);
  const ids = e.aulasPassadas.map(a => a.id);
  assert.equal(ids[0], "t1_2026-12-01");
  assert.ok(e.aulasPassadas.every(a => a.data < HOJE && a.data >= "2026-09-09"));
  assert.ok(e.aulasPassadas.some(a => a.data < "2026-10-01"));
  assert.ok(!ids.includes("t1_2026-11-24")); // passou para a Camila
  assert.ok(!ids.includes("t3_2026-12-05")); // não é dele
});

test("feedback da aula na tela do professor (versão 3): nota com frase, revisar, técnicas pela % e comentários", async () => {
  const { feedbackHTML } = await import("../js/professor/telas/feedback.js");
  assert.match(feedbackHTML(undefined), /Nenhum aluno avaliou esta aula ainda/);
  const um = feedbackHTML({ respostas: 1, tecnicas: [{ nome: "R", bem: 1, asvezes: 0, nao: 0 }], notas: { 1: 0, 2: 0, 3: 0, 4: 1, 5: 0 }, media: 4, dificil: [], comentarios: [] });
  assert.ok(um.includes("1 avaliou") && um.includes("<b>4,0</b>") && um.includes("Aula tranquila"));
  assert.ok(!um.includes("O que foi difícil") && !um.includes("comentário") && !um.includes("Revisar na próxima aula"), "sem difícil, comentário nem revisar");
  const h = feedbackHTML({ respostas: 8, tecnicas: [{ nome: "Raspagem", bem: 7, asvezes: 1, nao: 0 }, { nome: "Passagem <x>", bem: 2, asvezes: 3, nao: 3 }],
    notas: { 1: 1, 2: 2, 3: 2, 4: 2, 5: 1 }, media: 2.9, anterior: 3.4, dificil: [{ nome: "Ritmo rápido", n: 3 }, { nome: "<b>Pegada</b>", n: 1 }],
    comentarios: ["Explica de novo a <pegada>", "Gostei"] });
  for (const t of ["Como a turma saiu", "8 avaliaram", "<b>2,9</b>", "Aula puxada", "▼ 0,5 desde a última aula", "Revisar na próxima aula", "só 25% conseguiu fazer", "O que foi difícil", "Ritmo rápido", "2 comentários", "Gostei"]) assert.ok(h.includes(t), t);
  assert.ok(h.includes("Passagem &lt;x&gt;") && h.includes("&lt;pegada&gt;") && h.includes("&lt;b&gt;Pegada") && !h.includes("<x>") && !h.includes("<pegada>"));
  assert.ok(h.indexOf("25<small>%") < h.indexOf("88<small>%"), "a que menos saiu vem primeiro");
  const muitas = feedbackHTML({ respostas: 3, tecnicas: ["A", "B", "C", "D", "E"].map((nome, i) => ({ nome, bem: i + 1, asvezes: 1, nao: 0 })), notas: { 5: 3 }, media: 5, dificil: [], comentarios: [] });
  assert.match(muitas, /Ver todas as técnicas \(5\)/);
  const { readFileSync } = await import("node:fs");
  assert.match(readFileSync("js/professor/telas/agenda.js", "utf8"), /\$\{f\.respostas\} \$\{f\.respostas === 1 \? \"avaliou\" : \"avaliaram\"\}/);
  assert.match(readFileSync("js/professor/telas/aula.js", "utf8"), /feedbackHTML\(e\.espelho\.feedback\?\.\[aula\.id\]\)/);
});

test("comentários fechados: mostra quantos e abre ao tocar, um embaixo do outro", async () => {
  const { feedbackHTML } = await import("../js/professor/telas/feedback.js");
  const base = { respostas: 2, tecnicas: [], notas: { 1: 0, 2: 0, 3: 0, 4: 2, 5: 0 }, media: 4, dificil: [] };
  const h = feedbackHTML({ ...base, comentarios: ["Gostei", "Explica de novo"] });
  assert.match(h, /<details class="pp-fb-coments">\s*<summary>[^<]*2 comentários/);
  assert.ok(!/<details[^>]* open/.test(h), "começa fechado");
  assert.ok(h.lastIndexOf("Gostei") > h.indexOf("</summary>") && h.lastIndexOf("Explica de novo") > h.indexOf("</summary>"), "todos abrem embaixo");
  assert.match(h, /<q class="pp-fb-previa">Gostei<\/q><\/summary>/, "um deles à mostra com o cartão fechado");
  assert.match(feedbackHTML({ ...base, comentarios: ["Só um"] }), /<summary>[^<]*1 comentário</);
});
