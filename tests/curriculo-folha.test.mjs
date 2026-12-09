// A folha da GB tem mais que tema e técnicas: defesa pessoal (com subtítulo), jiu-jitsu esportivo,
// treino educativo, treino específico e tópicos, com as técnicas numeradas. Tudo opcional (o formato antigo continua valendo).
import { test } from "node:test";
import assert from "node:assert/strict";
import { lerCurriculo, temaDaAula } from "../js/logica/tema.js";

const semana15 = [{ programa: "GB1", semana: 15, aulaA: {
  tema: "Guarda por cima: abrir a guarda em pé e leg drag", defesa: "Strike",
  tecnicas: [
    { numero: 5, secao: "defesa", nome: "Defesa de chute frontal + cotovelada", categoria: "Quedas" },
    { numero: 6, secao: "esportivo", nome: "Abrir a guarda em pé com as duas mãos na calça", categoria: "Passagem" },
    { numero: 7, nome: "Passagem de leg drag", categoria: "Passagem" }
  ],
  educativo: "Abertura de guarda + passagem de guarda + imobilização lateral (repete)", especifico: "Guarda", topico: "A etiqueta do tatame"
}, aulaB: { tema: "Guarda por cima", tecnicas: [] } }];

test("folha: lê defesa, educativo, específico, tópico e técnicas numeradas com seção", () => {
  const [s] = lerCurriculo(JSON.stringify(semana15));
  assert.equal(s.aulaA.defesa, "Strike");
  assert.equal(s.aulaA.educativo, "Abertura de guarda + passagem de guarda + imobilização lateral (repete)");
  assert.equal(s.aulaA.especifico, "Guarda");
  assert.equal(s.aulaA.topico, "A etiqueta do tatame");
  assert.deepEqual(s.aulaA.tecnicas[0], { nome: "Defesa de chute frontal + cotovelada", categoria: "Quedas", secao: "defesa", numero: 5 });
  assert.equal(s.aulaA.tecnicas[2].secao, "esportivo"); // sem seção = jiu-jitsu esportivo
});

test("folha: formato antigo continua igual (sem campos novos)", () => {
  const [s] = lerCurriculo(JSON.stringify([{ programa: "GB1", semana: 1, aulaA: { tema: "X", tecnicas: [{ nome: "Y", categoria: "Z" }] } }]));
  assert.deepEqual(s.aulaA, { tema: "X", tecnicas: [{ nome: "Y", categoria: "Z" }] });
});

test("folha: seção desconhecida vira esportivo e número inválido some", () => {
  const [s] = lerCurriculo(JSON.stringify([{ programa: "GB1", semana: 1, aulaA: { tema: "X", tecnicas: [{ nome: "Y", secao: "outra", numero: "abc" }] } }]));
  assert.deepEqual(s.aulaA.tecnicas[0], { nome: "Y", categoria: "", secao: "esportivo" });
});

test("folha: temaDaAula devolve os campos da folha", () => {
  const d = { cronograma: lerCurriculo(JSON.stringify(semana15)), config: { ancoras: [{ programa: "GB1", semana: 15, data: "2026-12-07" }] } };
  const [t] = temaDaAula(d, { programa: "GB1", aula: "A" }, "2026-12-08");
  assert.equal(t.semana, 15);
  assert.equal(t.defesa, "Strike");
  assert.equal(t.topico, "A etiqueta do tatame");
  assert.equal(t.tecnicas[0].numero, 5);
});

import { tecnicasEmLinhas, linhasEmTecnicas } from "../js/logica/tema.js";

test("folha: linhas do formulário ↔ técnicas (número opcional, categoria depois da barra)", () => {
  const tecs = linhasEmTecnicas("05. Defesa de chute frontal + cotovelada | Quedas\n\nPassagem de leg drag", "esportivo");
  assert.deepEqual(tecs, [
    { nome: "Defesa de chute frontal + cotovelada", categoria: "Quedas", secao: "esportivo", numero: 5 },
    { nome: "Passagem de leg drag", categoria: "", secao: "esportivo" }]);
  assert.equal(tecnicasEmLinhas(tecs), "05. Defesa de chute frontal + cotovelada | Quedas\nPassagem de leg drag");
});
