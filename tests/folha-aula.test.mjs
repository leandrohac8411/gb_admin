import { test } from "node:test";
import assert from "node:assert/strict";
import { secoesDaAula } from "../js/logica/folha.js";

test("folha: divide em defesa pessoal e jiu-jitsu esportivo, com os treinos e o tópico", () => {
  const r = secoesDaAula({ programa: "GB1", tema: "Guarda por cima: abrir a guarda em pé", defesa: "Strike",
    tecnicas: [{ nome: "Defesa de chute", secao: "defesa", numero: 5 }, { nome: "Abrir a guarda", secao: "esportivo", numero: 6 }],
    educativo: "Abertura + passagem", especifico: "Guarda", topico: "A etiqueta do tatame" });
  assert.deepEqual(r.secoes.map(s => [s.titulo, s.sub, s.tecnicas.length]), [["Defesa pessoal", "Strike", 1], ["Jiu-jitsu esportivo", "Guarda por cima", 1]]);
  assert.deepEqual(r.extras, [["Treino educativo GB1", "Abertura + passagem"], ["Treino específico", "Guarda"], ["Tópicos GB1", "A etiqueta do tatame"]]);
});

test("folha: aula no formato antigo vira uma lista só de técnicas", () => {
  const r = secoesDaAula({ programa: "GB2", tema: "Costas", tecnicas: [{ nome: "A" }, { nome: "B" }] });
  assert.deepEqual(r.secoes.map(s => [s.titulo, s.tecnicas.length]), [["Técnicas", 2]]);
  assert.deepEqual(r.extras, []);
});

test("folha: sem técnicas e sem campos, nada para mostrar", () => {
  assert.deepEqual(secoesDaAula({ programa: "GB1", tema: "X", tecnicas: [] }), { secoes: [], extras: [] });
});
