// Cronômetro do professor: relógio da aula (pela grade) e rounds de luta/descanso, tudo por horário de início
// (não atrasa com o celular bloqueado). 5 s de "Prepare-se" antes de cada round.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { novaSessao, estadoRounds, pausar, retomar, proximoRound, maisUmRound, sugestoes, relogioAula, mmss, totalRounds } from "../js/logica/cronometro.js";

const S = 1000, cfg = { lutaS: 300, descansoS: 30, rounds: 3 };

test("mm:ss arredonda o segundo para cima e aceita mais de uma hora em minutos", () => {
  assert.equal(mmss(0), "00:00");
  assert.equal(mmss(278.2 * S), "04:39");
  assert.equal(mmss(36 * 60 * S), "36:00");
  assert.equal(mmss(-5), "00:00");
});

test("total dos rounds: luta × rounds + descanso entre eles (sem descanso depois do último)", () => {
  assert.equal(totalRounds(cfg), 3 * 300 + 2 * 30);
  assert.equal(totalRounds({ lutaS: 360, descansoS: 30, rounds: 3 }), 19 * 60);
});

test("começa com 5 s de prepare-se, depois luta, descanso e prepare-se no fim do descanso", () => {
  const s = novaSessao(cfg, 0);
  assert.deepEqual(estadoRounds(s, 1 * S), { fase: "prep", round: 1, rounds: 3, restanteMs: 4 * S, lutadoMs: 0 });
  const luta = estadoRounds(s, (5 + 21.8) * S);
  assert.equal(luta.fase, "luta"); assert.equal(luta.round, 1); assert.equal(Math.round(luta.restanteMs), 278.2 * S);
  const desc = estadoRounds(s, (5 + 300 + 6) * S);
  assert.deepEqual([desc.fase, desc.round, desc.restanteMs], ["descanso", 1, 24 * S]);
  const prep = estadoRounds(s, (5 + 300 + 27) * S);
  assert.deepEqual([prep.fase, prep.round, prep.restanteMs], ["prep", 2, 3 * S]);
  assert.equal(estadoRounds(s, (5 + 300 + 30 + 1) * S).round, 2);
});

test("acaba depois do último round e conta o tempo lutado", () => {
  const s = novaSessao(cfg, 0);
  const fim = estadoRounds(s, (5 + totalRounds(cfg) + 1) * S);
  assert.equal(fim.fase, "fim");
  assert.equal(fim.lutadoMs, 900 * S);
  assert.equal(fim.round, 3);
});

test("pausar congela o round; retomar continua de onde parou", () => {
  const s = novaSessao(cfg, 0);
  pausar(s, 100 * S);
  assert.equal(estadoRounds(s, 500 * S).restanteMs, estadoRounds(s, 100 * S).restanteMs);
  assert.equal(estadoRounds(s, 500 * S).pausado, true);
  retomar(s, 500 * S);
  assert.equal(Math.round(estadoRounds(s, 510 * S).restanteMs), (300 - 105) * S);
});

test("próximo round: na luta, vai para o prepare-se do seguinte; no descanso, começa já; no último, encerra", () => {
  const s = novaSessao(cfg, 0);
  proximoRound(s, 50 * S);
  const e = estadoRounds(s, 50 * S);
  assert.deepEqual([e.fase, e.round, e.restanteMs], ["prep", 2, 5 * S]);
  proximoRound(s, 51 * S);
  assert.deepEqual([estadoRounds(s, 51 * S).fase, estadoRounds(s, 51 * S).round, estadoRounds(s, 51 * S).restanteMs], ["luta", 2, 300 * S]);
  proximoRound(s, 52 * S); proximoRound(s, 53 * S);
  assert.equal(estadoRounds(s, 53 * S).round, 3);
  proximoRound(s, 54 * S);
  assert.equal(estadoRounds(s, 54 * S).fase, "fim");
});

test("mais um round aumenta o total", () => {
  const s = novaSessao(cfg, 0);
  maisUmRound(s);
  assert.equal(estadoRounds(s, 10 * S).rounds, 4);
});

test("sugestões: até 4 combinações que cabem no tempo que falta, com rounds de 5, 6 e 3 minutos primeiro", () => {
  const r = sugestoes(24 * 60, 30);
  assert.deepEqual(r.map(x => `${x.rounds}x${x.lutaS / 60}`), ["4x5", "3x6", "7x3", "5x4"]);
  assert.equal(r[1].totalS, 19 * 60);
  for (const x of r) assert.ok(x.totalS <= 24 * 60);
  assert.deepEqual(sugestoes(5 * 60, 30).map(x => `${x.rounds}x${x.lutaS / 60}`), ["1x5", "1x3", "1x4"]);
  assert.deepEqual(sugestoes(60, 30), []);
});

test("relógio da aula: pelo horário e duração da grade, com minutos extras", () => {
  const r = relogioAula({ data: "2026-12-14", horario: "19:00", duracaoMin: 60 }, new Date(2026, 11, 14, 19, 24).getTime());
  assert.equal(r.restanteMs, 36 * 60 * S);
  assert.equal(r.decorridoMs, 24 * 60 * S);
  assert.equal(r.fracao, 0.4);
  assert.equal(r.inicio, "19:00"); assert.equal(r.termino, "20:00");
  const extra = relogioAula({ data: "2026-12-14", horario: "19:00", duracaoMin: 60, extraMin: 5 }, new Date(2026, 11, 14, 19, 24).getTime());
  assert.equal(extra.termino, "20:05");
  const antes = relogioAula({ data: "2026-12-14", horario: "19:00", duracaoMin: 60 }, new Date(2026, 11, 14, 18, 50).getTime());
  assert.equal(antes.situacao, "antes");
  const depois = relogioAula({ data: "2026-12-14", horario: "19:00", duracaoMin: 60 }, new Date(2026, 11, 14, 20, 1).getTime());
  assert.deepEqual([depois.situacao, depois.restanteMs], ["acabou", 0]);
});

test("tela do cronômetro: textos de tatame, rota no portal e botão na aula", async () => {
  const tela = await readFile(new URL("../js/professor/telas/cronometro.js", import.meta.url), "utf8");
  for (const t of ["Lutando", "Descanso", "Prepare-se", "Troque de parceiro", "Falta da aula", "Começar as lutas", "Tela cheia"]) assert.match(tela, new RegExp(t));
  assert.doesNotMatch(tela, /Rolando/i);
  const app = await readFile(new URL("../js/professor/app.js", import.meta.url), "utf8");
  assert.match(app, /"cronometro"/);
  const aula = await readFile(new URL("../js/professor/telas/aula.js", import.meta.url), "utf8");
  assert.match(aula, /#cronometro\//);
});
