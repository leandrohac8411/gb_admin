// BJJ Core multiacademia: caminhos, limite do plano, entrada e convite (plano 2026-12-05, Task 1).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SUPERADMIN_UID, emAcademia, definirAcademiaAtual, academiaAtual, caminho, idDaAcademia, contarAtivos,
  situacaoDoLimite, decidirEntrada, membroDoConvite, mensagemConvite, textoDoLimite
} from "../js/logica/academia.js";

test("caminho da academia: tudo começa por academias/{id}", () => {
  assert.deepEqual(emAcademia("gb", "painel", "alunos"), ["academias", "gb", "painel", "alunos"]);
  assert.throws(() => emAcademia("", "x"), /Sem academia/);
  definirAcademiaAtual("a1");
  assert.equal(academiaAtual(), "a1");
  assert.deepEqual(caminho("rostos"), ["academias", "a1", "rostos"]);
  definirAcademiaAtual(null);
  assert.throws(() => caminho("rostos"), /Sem academia/);
  assert.equal(SUPERADMIN_UID, "Uhr6XYnS5jcaLEB05MaJFW11Msu1");
});

test("id da academia a partir do nome", () => {
  assert.equal(idDaAcademia("GB Sobradinho"), "gb-sobradinho");
  assert.equal(idDaAcademia("  Alliance – Asa Sul! "), "alliance-asa-sul");
  assert.equal(idDaAcademia("Ação Jiu-Jitsu Ômega"), "acao-jiu-jitsu-omega");
  assert.ok(idDaAcademia("x".repeat(80)).length <= 40);
});

test("só alunos ativos contam para o plano", () => {
  assert.equal(contarAtivos([{ status: "ativo" }, { status: "trancado" }, { status: "ativo" }, { status: "inativo" }]), 2);
  assert.equal(contarAtivos(undefined), 0);
});

test("limite do plano: aviso com 90%, cheio no limite", () => {
  assert.deepEqual(situacaoDoLimite(134, 150), { nivel: "ok", restantes: 16 });
  assert.deepEqual(situacaoDoLimite(135, 150), { nivel: "aviso", restantes: 15 });
  assert.deepEqual(situacaoDoLimite(150, 150), { nivel: "cheio", restantes: 0 });
  assert.deepEqual(situacaoDoLimite(160, 150), { nivel: "cheio", restantes: 0 });
  assert.deepEqual(situacaoDoLimite(10, 0), { nivel: "ok", restantes: Infinity });
  assert.deepEqual(situacaoDoLimite(10, undefined), { nivel: "ok", restantes: Infinity });
});

test("texto do limite para a academia", () => {
  assert.equal(textoDoLimite(situacaoDoLimite(135, 150), 150), "Faltam 15 vagas no seu plano (135 de 150).");
  assert.equal(textoDoLimite(situacaoDoLimite(149, 150), 150), "Falta 1 vaga no seu plano (149 de 150).");
  assert.equal(textoDoLimite(situacaoDoLimite(150, 150), 150), "Seu plano chegou a 150 alunos ativos. Para cadastrar mais, fale com o BJJ Core.");
  assert.equal(textoDoLimite(situacaoDoLimite(10, 150), 150), "");
});

test("entrada: decide o que abrir para quem logou", () => {
  const ativa = { id: "gb", status: "ativa" }, suspensa = { id: "gb", status: "suspensa" };
  const membro = { academiaId: "gb", papel: "dono" }, convite = { academiaId: "gb", papel: "equipe" };
  assert.deepEqual(decidirEntrada({ superadmin: true, emailVerificado: true, membro: null }), { tipo: "bjjcore" });
  assert.deepEqual(decidirEntrada({ superadmin: true, emailVerificado: true, membro, academia: ativa }), { tipo: "painel", academiaId: "gb" });
  assert.deepEqual(decidirEntrada({ superadmin: false, emailVerificado: false, membro: null, convite }), { tipo: "verificar" });
  assert.deepEqual(decidirEntrada({ superadmin: false, emailVerificado: true, membro, academia: suspensa }), { tipo: "suspensa", academiaId: "gb" });
  // O superadmin entra mesmo com a própria academia suspensa (para resolver).
  assert.deepEqual(decidirEntrada({ superadmin: true, emailVerificado: true, membro, academia: suspensa }), { tipo: "bjjcore" });
  assert.deepEqual(decidirEntrada({ superadmin: false, emailVerificado: true, membro: null, convite }), { tipo: "aceitar", academiaId: "gb" });
  assert.deepEqual(decidirEntrada({ superadmin: false, emailVerificado: true, membro: null, convite: null }), { tipo: "semAcesso" });
  // Membro de uma academia que sumiu: sem acesso (não abre um painel vazio).
  assert.deepEqual(decidirEntrada({ superadmin: false, emailVerificado: true, membro, academia: null }), { tipo: "semAcesso" });
});

test("membro nasce do convite, com o e-mail em minúsculas", () => {
  assert.deepEqual(membroDoConvite({ academiaId: "a1", papel: "equipe", nome: "Ana" }, { uid: "u1", email: "Ana@X.com" }),
    { academiaId: "a1", papel: "equipe", email: "ana@x.com", nome: "Ana" });
  assert.equal(membroDoConvite({ academiaId: "a1", papel: "qualquer" }, { uid: "u1", email: "b@x.com", nome: "Bia" }).papel, "equipe");
  assert.equal(membroDoConvite({ academiaId: "a1", papel: "dono" }, { uid: "u1", email: "b@x.com", nome: "Bia" }).nome, "Bia");
});

test("mensagem pronta do convite", () => {
  const m = mensagemConvite({ email: "ana@x.com", academia: "GB Sobradinho", papel: "equipe" });
  for (const t of ["admin.bjjcore.com.br", "ana@x.com", "Primeiro acesso", "GB Sobradinho"]) assert.ok(m.includes(t), t);
});
