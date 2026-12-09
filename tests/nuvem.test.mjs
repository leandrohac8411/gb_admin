import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { alunoNuvem, rostoNuvem, checkinNuvem, turmaNuvem } from "../js/logica/validar-nuvem.js";
import { gerarDados } from "../js/dados-ficticios.js";

const XSS = '<img src=x onerror=alert(1)>';
const v = (x = 0) => Array.from({ length: 128 }, (_, k) => (k === 0 ? x : 0));
const CONS = { por: "Leandro", responsavel: true, data: "2026-11-23" };

test("alunoNuvem aceita aluno válido, só com os campos do banco, e recusa faixa falsa", () => {
  const d = gerarDados("2026-11-20");
  const a = alunoNuvem(d.alunos[0]);
  assert.equal(a.nome, d.alunos[0].nome);
  assert.equal(a.real, true);
  assert.equal(a.valor, undefined);
  assert.equal(alunoNuvem({ ...d.alunos[0], faixa: XSS }), null);
  assert.equal(alunoNuvem({ ...d.alunos[0], status: "hacker" }), null);
  assert.equal(alunoNuvem({ ...d.alunos[0], nome: "x".repeat(300) }).nome.length, 80);
  assert.equal(alunoNuvem(null), null);
});

test("rostoNuvem exige consentimento, até 3 descritores e miniatura JPEG", () => {
  assert.equal(rostoNuvem({ descritores: [v()] }), null);
  assert.equal(rostoNuvem({ descritores: [v(), v(), v(), v()], consentimento: CONS }), null);
  assert.equal(rostoNuvem({ descritores: [v()], mini: "data:text/html,<b>oi</b>", consentimento: CONS }), null);
  assert.equal(rostoNuvem({ descritores: [v()], consentimento: { ...CONS, por: "x" } }), null);
  assert.equal(rostoNuvem({ descritores: [v()], consentimento: { ...CONS, data: "ontem" } }), null);
  assert.equal(rostoNuvem({ descritores: [[1, 2]], consentimento: CONS }), null);
  const r = rostoNuvem({ descritores: [v(0.1)], mini: "data:image/jpeg;base64,AAAA", consentimento: CONS });
  assert.equal(r.d0.length, 128);
  assert.equal(r.d1, undefined);
  assert.deepEqual(r.consentimento, CONS);
  assert.equal(r.mini, "data:image/jpeg;base64,AAAA");
});

test("checkinNuvem recusa origem desconhecida", () => {
  const c = { alunoId: "a1", turmaId: "d-1-1230", data: "2026-11-23", hora: "12:30", origem: "rosto" };
  assert.deepEqual(checkinNuvem(c), c);
  assert.equal(checkinNuvem({ ...c, origem: "x" }), null);
  assert.equal(checkinNuvem({ ...c, data: "23/11" }), null);
});

test("turmaNuvem recusa horário e dia inválidos", () => {
  const t = { diaSemana: 1, horario: "12:30", programa: "GB1", professor: "Prof. X", duracaoMin: 60, categoria: "adulto" };
  assert.deepEqual(turmaNuvem(t), t);
  assert.equal(turmaNuvem({ ...t, horario: "25:00" }), null);
  assert.equal(turmaNuvem({ ...t, diaSemana: 7 }), null);
  assert.equal(turmaNuvem({ ...t, categoria: "vip" }), null);
});

test("firestore.rules: dono do BJJ Core reconhecido pelo UID, nunca só pelo e-mail", async () => {
  const { SUPERADMIN_UID } = await import("../js/logica/academia.js");
  const regras = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
  for (const nome of ["permitido", "superadmin"]) {
    const i = regras.indexOf(`function ${nome}()`), f = regras.slice(i, regras.indexOf("}", i));
    assert.doesNotMatch(f, /token\.email/, "com o cadastro aberto, e-mail sozinho não prova quem é");
    assert.deepEqual([...f.matchAll(/'([A-Za-z0-9]{20,40})'/g)].map(m => m[1]), [SUPERADMIN_UID], nome);
  }
});

test("multiacademia: sem lista fixa de e-mails no app (quem entra é decidido pelo membros/{uid})", () => {
  assert.doesNotMatch(readFileSync(new URL("../js/nuvem/config.js", import.meta.url), "utf8"), /export const USERS/);
  assert.doesNotMatch(readFileSync(new URL("../js/telas/index.js", import.meta.url), "utf8"), /USERS/);
});

import { modoInicial } from "../js/logica/validar-nuvem.js";

test("modoInicial: demo só sem config; sem login, login; logado, entrar (a academia decide o resto)", () => {
  const u = { email: "qualquer@x.com", uid: "u1" };
  assert.equal(modoInicial({ configurado: true, usuario: u }), "entrar");
  assert.equal(modoInicial({ configurado: true, usuario: null }), "login");
  assert.equal(modoInicial({ configurado: false, usuario: null }), "demo");
  assert.equal(modoInicial({ configurado: false, usuario: u }), "demo");
});
