// Família no portal: um e-mail reúne o adulto e as crianças de quem ele é o responsável (plano 2026-12-11, tarefa 8).
import { test } from "node:test";
import assert from "node:assert/strict";
import { loginDoAluno, podeTerAcesso, acessosPorEmail, espelhoAluno } from "../js/logica/portal.js";

const kid = (id, nome, email, extra = {}) => ({ id, nome, categoria: "kids", status: "ativo", faixa: "branca", graus: 0, desde: "2025-01-01", responsavel: { nome: "Leo Lima", email, cpf: "52998224725", endereco: "Quadra 9 casa 1" }, ...extra });
const leo = { id: "a1", nome: "Leo Lima", categoria: "adulto", status: "ativo", emailPortal: "leo@x.com", cpf: "52998224725", endereco: "Quadra 9 casa 1" };

test("login: adulto pelo próprio e-mail, criança pelo e-mail do responsável", () => {
  assert.equal(loginDoAluno(leo), "leo@x.com");
  assert.equal(loginDoAluno(kid("k1", "Davi", "LEO@x.com ")), "leo@x.com");
  assert.equal(loginDoAluno(kid("k1", "Davi", "")), "");
  assert.equal(loginDoAluno({ ...leo, emailPortal: "", responsavel: { email: "mae@x.com" } }), "", "adulto não usa o e-mail do responsável");
  assert.equal(podeTerAcesso(kid("k1", "Davi", "leo@x.com")), true);
  assert.equal(podeTerAcesso(kid("k1", "Davi", "")), false);
  assert.equal(podeTerAcesso(leo), true);
});

test("pai que treina e 3 filhos: um login com 4 perfis, o pai é o principal", () => {
  const { acessos, excedentes } = acessosPorEmail([kid("k3", "Pedro", "leo@x.com"), leo, kid("k1", "Ana", "leo@x.com"), kid("k2", "Bia", "leo@x.com")], "gb");
  assert.equal(acessos.size, 1);
  const a = acessos.get("leo@x.com");
  assert.equal(a.alunoId, "a1");
  assert.equal(a.nome, "Leo Lima");
  assert.equal(a.ativo, true);
  assert.equal(a.academiaId, "gb");
  assert.equal(Object.keys(a.perfis).length, 4);
  assert.deepEqual(a.perfis.k1, { nome: "Ana", kids: true });
  assert.deepEqual(a.perfis.a1, { nome: "Leo Lima", kids: false });
  assert.deepEqual(a.kids, ["k1", "k2", "k3"]);
  assert.equal(excedentes.length, 0);
});

test("só filhos: o principal é o primeiro em ordem alfabética", () => {
  const { acessos } = acessosPorEmail([kid("k2", "Bia", "mae@x.com"), kid("k1", "Ana", "mae@x.com")], "gb");
  assert.equal(acessos.get("mae@x.com").alunoId, "k1");
});

test("criança sem e-mail do responsável fica sem acesso", () => {
  assert.equal(acessosPorEmail([kid("k1", "Ana", "")], "gb").acessos.size, 0);
});

test("mais de 8 no mesmo e-mail: 8 perfis e os outros avisados", () => {
  const nove = Array.from({ length: 9 }, (_, i) => kid(`k${i}`, `Filho ${String.fromCharCode(65 + i)}`, "f@x.com"));
  const { acessos, excedentes } = acessosPorEmail(nove, "gb");
  assert.equal(Object.keys(acessos.get("f@x.com").perfis).length, 8);
  assert.deepEqual(excedentes, ["Filho I"]);
});

test("trancado sai do menu; todos trancados = acesso desligado", () => {
  const { acessos } = acessosPorEmail([leo, kid("k1", "Ana", "leo@x.com", { status: "trancado" })], "gb");
  assert.deepEqual(Object.keys(acessos.get("leo@x.com").perfis), ["a1"]);
  const so = acessosPorEmail([kid("k1", "Ana", "m@x.com", { status: "trancado" })], "gb").acessos.get("m@x.com");
  assert.equal(so.ativo, false);
  assert.equal(so.alunoId, "k1");
  assert.deepEqual(so.perfis, {});
});

test("nada de CPF nem endereço nos espelhos", () => {
  const { acessos } = acessosPorEmail([leo, kid("k1", "Ana", "leo@x.com")], "gb");
  const d = { turmas: [], checkins: [], mensalidades: [], graduacoes: [], eventos: [], planos: [], config: {}, alunos: [leo] };
  const tudo = JSON.stringify([...acessos.values()]) + JSON.stringify(espelhoAluno(d, kid("k1", "Ana", "leo@x.com"), "2026-12-11")) + JSON.stringify(espelhoAluno(d, leo, "2026-12-11"));
  assert.ok(!tudo.includes("52998224725") && !tudo.includes("Quadra 9"));
});

test("ficha: cartão do portal — adulto sem e-mail pode liberar; criança mostra o login da família", async () => {
  const { cartaoPortal } = await import("../js/telas/portal-cartao.js");
  assert.match(cartaoPortal({ categoria: "adulto", nome: "Leo", status: "ativo" }), /Liberar acesso/);
  const k = cartaoPortal({ categoria: "kids", nome: "Ana", status: "ativo", responsavel: { email: "leo@x.com" } });
  assert.match(k, /leo@x\.com/);
  assert.match(k, /família/);
  assert.doesNotMatch(k, /Liberar acesso/);
  assert.match(cartaoPortal({ categoria: "kids", nome: "Ana", status: "ativo", responsavel: {} }), /e-mail do responsável/);
});

test("aos 16: passou para adulto, sai do login da família e a ficha pede o e-mail dele", async () => {
  const { loginDoAluno } = await import("../js/logica/portal.js");
  const virou = { ...kid("k1", "Ana", "leo@x.com"), categoria: "adulto" };
  assert.equal(loginDoAluno(virou), "");
  const { readFileSync } = await import("node:fs");
  const g = readFileSync("js/telas/graduacoes.js", "utf8");
  assert.ok(g.includes("abrirFormAluno(store, a") && g.includes("passa a ter o próprio login no portal"));
});
