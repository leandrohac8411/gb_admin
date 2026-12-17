import { test } from "node:test";
import assert from "node:assert/strict";
import { itensDoSalvar, cortarCopia, emLotes, deveRegistrarEntrada, frase, rotuloDoItem } from "../js/logica/auditoria.js";

const base = { itens: { alunos: { a1: { j: '{"faixa":"branca","id":"a1","nome":"Ana"}', o: 1 } } }, config: '{"nome":"GB"}' };

test("edição e criação viram itens com o antes → depois", () => {
  const itens = itensDoSalvar(base, [{ doc: "alunos", itens: { a1: { id: "a1", nome: "Ana", faixa: "azul", _o: 1 }, a2: { id: "a2", nome: "Bia", _o: 2 } } }]);
  const ed = itens.find(i => i.id === "a1"), cr = itens.find(i => i.id === "a2");
  assert.equal(ed.tipo, "editou");
  assert.deepEqual(ed.mudancas, [{ campo: "faixa", antes: "branca", depois: "azul" }]);
  assert.equal(cr.tipo, "criou");
  assert.equal(cr.colecao, "alunos");
});

test("exclusão guarda a cópia do item", () => {
  const [x] = itensDoSalvar(base, [{ doc: "alunos", itens: { a1: null } }]);
  assert.equal(x.tipo, "excluiu");
  assert.equal(x.copia.nome, "Ana");
});

test("config alterada vira uma edição de config", () => {
  const [x] = itensDoSalvar(base, [{ doc: "config", valor: { nome: "GB Sobradinho" } }]);
  assert.equal(x.colecao, "config");
  assert.deepEqual(x.mudancas, [{ campo: "nome", antes: "GB", depois: "GB Sobradinho" }]);
});

test("balde mensal mostra a coleção certa", () => {
  const [x] = itensDoSalvar({ itens: {}, config: "{}" }, [{ doc: "checkins-2026-10", itens: { c1: { id: "c1", data: "2026-10-02" } } }]);
  assert.equal(x.colecao, "checkins");
});

test("foto e texto enorme são cortados na cópia", () => {
  const c = cortarCopia({ nome: "Ana", foto: "data:image/png;base64,AAAA", obs: "x".repeat(2500), sub: { mini: "data:x" } });
  assert.equal(c.nome, "Ana");
  assert.equal(c.foto, "(cortado)");
  assert.equal(c.obs, "(cortado)");
  assert.equal(c.sub.mini, "(cortado)");
});

test("exclusão em massa vira lotes de 20", () => {
  assert.deepEqual(emLotes(Array.from({ length: 45 }, (_, i) => i)).map(l => l.length), [20, 20, 5]);
});

test("entrada: no máximo uma a cada 4 horas", () => {
  const m = new Map(), arm = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
  const h = 3600e3, t0 = 1_800_000_000_000;
  assert.equal(deveRegistrarEntrada(arm, "professor", "u1", t0), true);
  assert.equal(deveRegistrarEntrada(arm, "professor", "u1", t0 + h), false);
  assert.equal(deveRegistrarEntrada(arm, "professor", "u1", t0 + 4 * h), true);
  assert.equal(deveRegistrarEntrada(arm, "aluno", "u1", t0 + 4 * h), true);
});

test("frases de gente", () => {
  const exc = frase({ nome: "Stephany Souza", app: "painel", tipo: "editou", itens: [{ tipo: "excluiu", colecao: "alunos", id: "a1", rotulo: "João Silva" }] });
  assert.match(exc, /Stephany excluiu o aluno João Silva/);
  assert.match(frase({ nome: "Fernando Correa", app: "professor", tipo: "entrou" }), /Fernando entrou no portal do professor/);
  assert.match(frase({ nome: "Fernando Correa", app: "professor", tipo: "acao", acao: "foto-aula" }), /Fernando postou a foto da aula/);
});

test("rótulo da mensalidade traz mês e aluno", () => {
  const d = { alunos: [{ id: "a1", nome: "João Silva" }] };
  assert.equal(rotuloDoItem("mensalidades", { alunoId: "a1", competencia: "2026-10" }, d), "Mensalidade 10/2026 · João Silva");
  assert.equal(rotuloDoItem("alunos", { nome: "Ana" }, d), "Ana");
});
