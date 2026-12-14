// Aula em andamento (/professor): chamada por toque, busca por nome, resumo e o envio da presença
// (o mesmo pedido que a foto usa: presencasProfessor, um por aula).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { listaDaChamada, marcadosIniciais, filtrarPorNome, resumoDaChamada, envioDaChamada } from "../js/logica/aula-andamento.js";

const aula = { id: "t1_2026-12-14", turmaId: "t1", data: "2026-12-14", categoria: "adulto" };
const estado = (extra = {}) => ({
  eu: { id: "p1" },
  alunos: {
    a1: { nome: "Bruno Exemplo", faixa: "azul", graus: 2, categoria: "adulto", etiquetas: ["graduar"] },
    a2: { nome: "Ana Exemplo", faixa: "branca", graus: 0, categoria: "adulto", etiquetas: [] },
    a3: { nome: "Átila Teste", faixa: "branca", graus: 1, categoria: "adulto", etiquetas: ["aniversario"] },
    k1: { nome: "Criança Teste", faixa: "cinza", graus: 3, categoria: "kids", etiquetas: [] }
  },
  espelho: { presencas: { "t1_2026-12-07": ["a2", "a1"], "t1_2026-11-30": ["a2"], "t9_2026-12-08": ["a3", "a3"] } },
  pedidos: [],
  presentes: () => [],
  ...extra
});

test("chamada: só a categoria da aula, quem mais vem nesta turma primeiro, depois por nome", () => {
  const l = listaDaChamada(estado(), aula);
  assert.deepEqual(l.map(a => [a.id, a.vezes]), [["a2", 2], ["a1", 1], ["a3", 0]]);
  assert.equal(l[0].faixa, "branca");
});

test("começa com quem já tem presença nesta aula (foto ou envio anterior)", () => {
  const m = marcadosIniciais(estado({ presentes: () => ["a1"] }), aula);
  assert.deepEqual([...m], ["a1"]);
});

test("busca por nome ignora acento e maiúscula", () => {
  const l = listaDaChamada(estado(), aula);
  assert.deepEqual(filtrarPorNome(l, "atila").map(a => a.id), ["a3"]);
  assert.deepEqual(filtrarPorNome(l, "  EXEMPLO ").map(a => a.id), ["a2", "a1"]);
  assert.equal(filtrarPorNome(l, "").length, 3);
});

test("resumo: presentes de quantos, e quem está para graduar ou de aniversário entre os presentes", () => {
  const l = listaDaChamada(estado(), aula);
  const r = resumoDaChamada(l, new Set(["a1", "a3"]));
  assert.deepEqual([r.presentes, r.total], [2, 3]);
  assert.deepEqual(r.graduar, ["Bruno Exemplo"]);
  assert.deepEqual(r.aniversario, ["Átila Teste"]);
});

test("envio: a lista marcada da aula, mantendo os convidados que a foto já mandou", () => {
  const e = estado({ pedidos: [{ id: aula.id, alunoIds: ["a2"], convidados: [{ nome: "Visitante" }] }] });
  const env = envioDaChamada(e, aula, new Set(["a1", "a3", "zz"]));
  assert.deepEqual(env, { turmaId: "t1", data: "2026-12-14", professorId: "p1", alunoIds: ["a1", "a3"], convidados: [{ nome: "Visitante" }] });
});

test("tela: chamada por toque e Finalizar aula; usa o envio que a foto já usa", async () => {
  const s = await readFile(new URL("../js/professor/telas/aula.js", import.meta.url), "utf8");
  for (const t of ["Aula em andamento", "Finalizar aula", "Buscar aluno", "envioDaChamada", "enviarPresenca"]) assert.ok(s.includes(t), t);
});

test("momento da aula: futura (organizar), andamento (15 min antes até o fim) e passou", async () => {
  const { momentoDaAula } = await import("../js/logica/aula-andamento.js");
  const a = { data: "2026-12-14", horario: "19:00", turma: { duracaoMin: 60 } };
  assert.equal(momentoDaAula(a, "2026-12-13", "23:00"), "futura");
  assert.equal(momentoDaAula(a, "2026-12-14", "18:44"), "futura");
  assert.equal(momentoDaAula(a, "2026-12-14", "18:45"), "andamento");
  assert.equal(momentoDaAula(a, "2026-12-14", "20:00"), "passou");
  assert.equal(momentoDaAula(a, "2026-12-15", "08:00"), "passou");
});

test("fique de olho: só quem é de costume no horário (mais de 5 presenças na turma) e está para graduar, faz aniversário ou sumiu", async () => {
  const { fiqueDeOlho } = await import("../js/logica/aula-andamento.js");
  const dias = n => Array.from({ length: n }, (_, i) => `2026-${i < 6 ? "11" : "10"}-${String(2 + i * 4).padStart(2, "0")}`);
  const presencas = {};
  const marcar = (turma, datas, ids) => datas.forEach(d => { (presencas[`${turma}_${d}`] ||= []).push(...ids); });
  marcar("t1", dias(6), ["reg", "grad", "niver"]);            // 6 vezes na t1: de costume
  marcar("t1", ["2026-12-10"], ["reg", "grad", "niver"]);     // e foram há pouco
  marcar("t1", dias(6), ["sum"]);                             // 6 vezes, mas a última foi em novembro
  marcar("t1", dias(3), ["pouco"]);                           // só 3 vezes: não é de costume
  const e = {
    alunos: {
      reg: { nome: "Regular", categoria: "adulto", etiquetas: [] },
      grad: { nome: "Grad Exemplo", categoria: "adulto", etiquetas: ["graduar"] },
      niver: { nome: "Niver Exemplo", categoria: "adulto", etiquetas: ["aniversario"] },
      sum: { nome: "Sumido Exemplo", categoria: "adulto", etiquetas: [] },
      pouco: { nome: "Pouco Exemplo", categoria: "adulto", etiquetas: ["graduar"] }
    },
    espelho: { presencas }
  };
  const r = fiqueDeOlho(e, { turmaId: "t1", data: "2026-12-14", categoria: "adulto" }, "2026-12-14");
  assert.deepEqual(r.map(x => [x.id, x.motivo]), [
    ["grad", "Perto de graduar"], ["niver", "Aniversário na semana"], ["sum", "Não vem há 22 dias"]]);
});

test("tela da aula: futura só organiza (sem foto, presença ou fique de olho); conteúdo sempre aberto", async () => {
  const s = await readFile(new URL("../js/professor/telas/aula.js", import.meta.url), "utf8");
  assert.match(s, /momentoDaAula\(/);
  assert.match(s, /fiqueDeOlho\(/);
  assert.doesNotMatch(s, /<details class="card pp-conteudo">/);
  assert.match(s, /momento === "futura"/);
});

test("check-in pelo celular: quem fez vem primeiro na chamada, marcado e com a etiqueta", () => {
  const l = listaDaChamada(estado(), aula, ["a3", "k1", "x9"]);
  assert.deepEqual(l.map(a => [a.id, a.checkin]), [["a3", true], ["a2", false], ["a1", false]]);
  const m = marcadosIniciais(estado({ presentes: () => ["a1"] }), aula, ["a3"]);
  assert.deepEqual([...m].sort(), ["a1", "a3"]);
  assert.deepEqual([...marcadosIniciais(estado(), aula)], []);
});

test("aula iniciada: Iniciar aula no horário, relógio do que já passou, lutas direto no cronômetro, conteúdo em Opções", async () => {
  const s = await readFile(new URL("../js/professor/telas/aula.js", import.meta.url), "utf8");
  for (const t of ["Iniciar aula", "Começar as lutas", "fez check-in", "ouvirCheckinsDaAula", "decorridoMs", "Tirar a foto da turma", "Conteúdo da aula"]) assert.ok(s.includes(t), t);
  assert.match(s, /#cronometro\/\$\{encodeURIComponent\(aula\.turmaId\)\}\/\$\{aula\.data\}\/lutas/);
  assert.doesNotMatch(s, /andamento = [^;]*\(naHora \|\| salva\?\.iniciada\)/, "não entra sozinha no horário");
  const c = await readFile(new URL("../js/professor/telas/cronometro.js", import.meta.url), "utf8");
  assert.match(c, /montar\(el, \[turmaId, data, abrir\], ctx\)/);
  assert.match(c, /abrir === "lutas"/);
  const n = await readFile(new URL("../js/professor/nuvem.js", import.meta.url), "utf8");
  assert.match(n, /export const ouvirCheckinsDaAula = \(turmaId, data, cb, erro\) =>/);
  assert.match(n, /caminho\("checkinsAluno"\)/);
});

test("foto da aula: tirar na hora ou escolher da galeria (foto que alguém mandou)", async () => {
  const s = await readFile(new URL("../js/professor/telas/aula.js", import.meta.url), "utf8");
  assert.ok(s.includes("Escolher da galeria"), "botão da galeria");
  // Um campo com câmera (capture) e outro sem, nos dois lugares da foto (tela da aula e aula iniciada).
  assert.equal((s.match(/capture="environment"/g) || []).length, 1, "a câmera sai de um só lugar (botoesFoto)");
  assert.match(s, /function botoesFoto\(/);
  assert.equal((s.match(/botoesFoto\(/g) || []).length, 3);
});
