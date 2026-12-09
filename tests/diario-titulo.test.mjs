import { test } from "node:test";
import assert from "node:assert/strict";
import { tituloDaAula, semanaDaAula } from "../js/aluno/logica/tecnicas.js";

const curriculo = {
  "GB1-15": { aulaA: { tema: "Guarda por cima: abrir a guarda em pé e leg drag" }, aulaB: { tema: "Guarda fechada: raspagem de tesoura" } },
  "GB2-13": { aulaB: { tema: "Costas: ataque com gola" } }
};
const ancoras = [{ programa: "GB1", data: "2026-11-30", semana: 15 }, { programa: "GB2", data: "2026-11-30", semana: 14 }];

test("título: tema livre e técnicas marcadas vêm primeiro", () => {
  assert.equal(tituloDaAula({ realizada: { temaLivre: "Drills" } }, curriculo, ancoras), "Drills");
  assert.equal(tituloDaAula({ realizada: { programa: "GB1", semana: 15, aula: "A" }, tecnicas: [{ nome: "Leg drag" }, { nome: "Toreando" }, { nome: "X" }] }, curriculo, ancoras), "Leg drag · Toreando");
});

test("título: sem técnicas, usa o tema do currículo da semana", () => {
  assert.equal(tituloDaAula({ realizada: { programa: "GB2", semana: 13, aula: "B" } }, curriculo, ancoras), "Costas: ataque com gola");
  assert.equal(tituloDaAula({ realizada: { programa: "GB1", semana: 9, aula: "A" } }, curriculo, ancoras), "Semana 9 · aula A", "sem tema cadastrado");
});

test("título: turma GB1 + GB2 mostra o tema de cada programa (sem 'Semana ?')", () => {
  const t = tituloDaAula({ data: "2026-12-02", realizada: { programa: "GB1+GB2", aula: "B" } }, curriculo, ancoras);
  assert.equal(t, "GB1: Guarda fechada: raspagem de tesoura · GB2: semana 14");
  assert.equal(tituloDaAula({ data: "2026-12-02", realizada: { programa: "GB1+GB2", aula: "B" } }, {}, []), "Aula B · GB1 + GB2");
  assert.equal(tituloDaAula({ data: "2026-12-02", realizada: {} }, {}, []), "Aula registrada");
});

test("título curto (lista do Diário): só a posição, sem '(avançado)'", () => {
  const cur = { ...curriculo, "GB2-13": { aulaB: { tema: "Estrangulamento com a gola por trás (avançado): variações e defesa" } },
    "GB2-14": { aulaB: { tema: "Defesa dos quatro apoios (avançado): variações e defesa" } } };
  const curto = { curto: true };
  assert.equal(tituloDaAula({ realizada: { programa: "GB2", semana: 13, aula: "B" } }, cur, ancoras, curto), "Estrangulamento com a gola por trás");
  assert.equal(tituloDaAula({ data: "2026-12-02", realizada: { programa: "GB1+GB2", aula: "B" } }, cur, ancoras, curto), "Guarda fechada · Defesa dos quatro apoios");
  assert.equal(tituloDaAula({ realizada: { programa: "GB1", semana: 9, aula: "A" } }, cur, ancoras, curto), "Semana 9 · aula A");
  assert.equal(tituloDaAula({ realizada: { temaLivre: "Drills de passagem" } }, cur, ancoras, curto), "Drills de passagem");
});

test("linha de baixo: a semana de cada programa, também na turma GB1 + GB2", () => {
  assert.equal(semanaDaAula({ data: "2026-12-02", realizada: { programa: "GB1+GB2", aula: "B" } }, ancoras), "GB1 sem. 15 · GB2 sem. 14");
  assert.equal(semanaDaAula({ data: "2026-11-25", realizada: { programa: "GB2", semana: 13, aula: "B" } }, ancoras), "GB2 sem. 13");
  assert.equal(semanaDaAula({ data: "2026-12-02", realizada: { programa: "GB1+GB2" } }, []), "GB1+GB2");
  assert.equal(semanaDaAula({ data: "2026-12-02", realizada: {} }, ancoras), "");
});
