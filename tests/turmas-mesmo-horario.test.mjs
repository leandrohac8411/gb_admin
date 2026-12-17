// Duas turmas no mesmo dia e horário: só Kids de idades que não se cruzam (ex.: Mini Campeões 3–6 e Kids 7–13).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { choqueDeHorario } from "../js/logica/turmas-horario.js";

const kids = { id: "k", diaSemana: 1, horario: "09:30", categoria: "kids", idadeMin: 7, idadeMax: 13 };
const adulto = { id: "a", diaSemana: 1, horario: "19:00", categoria: "adulto" };

test("Mini Campeões e Kids juntos às 9h30: pode", () => {
  assert.equal(choqueDeHorario([kids], { diaSemana: 1, horario: "09:30", categoria: "kids", idadeMin: 3, idadeMax: 6 }), false);
});
test("Kids com idades que se cruzam no mesmo horário: não pode", () => {
  assert.equal(choqueDeHorario([kids], { diaSemana: 1, horario: "09:30", categoria: "kids", idadeMin: 6, idadeMax: 9 }), true);
});
test("adulto no mesmo horário de outra turma: não pode", () => {
  assert.equal(choqueDeHorario([adulto], { diaSemana: 1, horario: "19:00", categoria: "adulto" }), true);
  assert.equal(choqueDeHorario([kids], { diaSemana: 1, horario: "09:30", categoria: "adulto" }), true);
});
test("editar a própria turma não choca com ela mesma; outro dia ou hora, sem choque", () => {
  assert.equal(choqueDeHorario([kids], { ...kids }, kids), false);
  assert.equal(choqueDeHorario([kids], { ...kids, diaSemana: 3 }), false);
});
test("a agenda usa a regra e mostra as duas turmas na mesma célula", () => {
  const a = readFileSync("js/telas/agenda.js", "utf8");
  assert.match(a, /choqueDeHorario\(d\.turmas, \{ diaSemana, horario, categoria: kids \? "kids" : "adulto", idadeMin: imin, idadeMax: imax \}, turma\)/);
  assert.match(a, /visiveis\.filter\(x => x\.diaSemana === i && x\.horario === h\)/);
});
