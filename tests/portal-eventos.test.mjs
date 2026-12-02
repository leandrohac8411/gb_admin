import { test } from "node:test";
import assert from "node:assert/strict";
import { espelhoEventos, eventosDoAluno, juntarInscricoesAluno, idInscricao, eventosDoPortal, resumoBotaoEventos } from "../js/logica/portal-eventos.js";

const HOJE = "2026-12-01";
const ev = (id, extra) => ({ id, titulo: `Evento ${id}`, tipo: "Campeonato", publico: "todos", data: "2026-12-20", hora: "09:00", local: "Ginásio", vagas: 3, descricao: "", inscritos: [], ...extra });
const ana = { id: "a1", nome: "Ana", status: "ativo", categoria: "adulto", faixa: "azul", nascimento: "1995-01-01", peso: 62, sexo: "F" };
const bia = { id: "a2", nome: "Bia", status: "ativo", categoria: "adulto", faixa: "branca" };
const kid = { id: "k1", nome: "Kid", status: "ativo", categoria: "kids", faixa: "cinza" };

test("espelho: só eventos de hoje em diante para adultos, sem nomes nem pagamentos", () => {
  const d = { eventos: [
    ev("e1", { inscritos: ["a1", "a2"], detalhes: { a1: { pago: true } } }),
    ev("e2", { data: "2026-11-20" }),
    ev("e3", { publico: "kids" }),
    ev("e4", { tipo: "Graduação", publico: "adulto", data: "2026-12-10" }),
    ev("e5", { tipo: "Confraternização", data: HOJE })
  ] };
  const m = espelhoEventos(d, HOJE);
  assert.deepEqual(m.eventos.map(e => e.id), ["e5", "e4", "e1"]);
  assert.deepEqual(m.eventos[2], { id: "e1", titulo: "Evento e1", tipo: "Campeonato", data: "2026-12-20", hora: "09:00", local: "Ginásio", descricao: "", vagas: 3, ocupadas: 2, pago: false, preco: "" });
  // Abertos para inscrição pelo aluno: não é graduação e ainda não passou.
  assert.deepEqual(m.eventosAbertos, ["e5", "e1"]);
});

test("do aluno: inscrito, categoria (sugerida ou a da academia) e acompanhantes", () => {
  const d = { eventos: [
    ev("e1", { inscritos: ["a1"], detalhes: { a1: { categoria: "Azul · Leve (academia)" } } }),
    ev("e2"),
    ev("e3", { tipo: "Confraternização", inscritos: ["a1"], detalhes: { a1: { acompanhantes: 2 } } }),
    ev("e4", { data: "2026-11-01", inscritos: ["a1"] })
  ] };
  assert.deepEqual(eventosDoAluno(d, ana, HOJE), {
    e1: { inscrito: true, categoria: "Azul · Leve (academia)", acompanhantes: 0, pagou: false, valor: 0 },
    e2: { inscrito: false, categoria: "Azul · Master 1 · Leve", acompanhantes: 0, pagou: false, valor: 0 },
    e3: { inscrito: true, categoria: "", acompanhantes: 2, pagou: false, valor: 0 }
  });
});

test("juntar: inscreve por ordem de chegada até acabar a vaga", () => {
  const eventos = [ev("e1", { vagas: 1 })];
  const pedidos = [
    { id: "a2_e1", alunoId: "a2", eventoId: "e1", quer: true, acompanhantes: 0, criadoEm: 2000 },
    { id: "a1_e1", alunoId: "a1", eventoId: "e1", quer: true, acompanhantes: 0, criadoEm: 1000 }
  ];
  const r = juntarInscricoesAluno(eventos, pedidos, { alunos: [ana, bia], hoje: HOJE });
  assert.deepEqual(eventos[0].inscritos, ["a1"]);
  assert.equal(r.mudou, true);
  assert.deepEqual(r.apagar.sort(), ["a1_e1", "a2_e1"]);
  assert.deepEqual(r.recusados.map(x => [x.alunoId, x.motivo]), [["a2", "esgotado"]]);
});

test("juntar: confraternização guarda acompanhantes; repetir o pedido só atualiza", () => {
  const eventos = [ev("e1", { tipo: "Confraternização", inscritos: ["a1"], detalhes: { a1: { acompanhantes: 1, pago: true } } })];
  const r = juntarInscricoesAluno(eventos, [{ id: "a1_e1", alunoId: "a1", eventoId: "e1", quer: true, acompanhantes: 3, criadoEm: 1 }], { alunos: [ana], hoje: HOJE });
  assert.deepEqual(eventos[0].inscritos, ["a1"]);
  assert.deepEqual(eventos[0].detalhes.a1, { acompanhantes: 3, pago: true });
  assert.equal(r.mudou, true);
});

test("juntar: cancelar até a véspera; no dia, ou com pagamento marcado, não sai", () => {
  const eventos = [ev("e1", { inscritos: ["a1", "a2"], detalhes: { a1: { categoria: "X" } } }), ev("e2", { data: HOJE, tipo: "Confraternização", inscritos: ["a1"] }),
    ev("e3", { tipo: "Confraternização", inscritos: ["a1"], detalhes: { a1: { pago: true } } })];
  const pedidos = ["e1", "e2", "e3"].map(e => ({ id: `a1_${e}`, alunoId: "a1", eventoId: e, quer: false, acompanhantes: 0, criadoEm: 1 }));
  const r = juntarInscricoesAluno(eventos, pedidos, { alunos: [ana], hoje: HOJE });
  assert.deepEqual(eventos[0].inscritos, ["a2"]);
  assert.equal(eventos[0].detalhes.a1, undefined);
  assert.deepEqual(eventos[1].inscritos, ["a1"]);
  assert.deepEqual(eventos[2].inscritos, ["a1"]);
  assert.deepEqual(r.recusados.map(x => [x.eventoId, x.motivo]).sort(), [["e2", "prazo"], ["e3", "pago"]]);
  assert.equal(r.apagar.length, 3);
});

test("juntar: recusa graduação, evento passado, público errado, aluno inativo e evento apagado", () => {
  const eventos = [ev("g", { tipo: "Graduação" }), ev("p", { data: "2026-11-30" }), ev("k", { publico: "kids" })];
  const pedidos = [
    { id: "a1_g", alunoId: "a1", eventoId: "g", quer: true, acompanhantes: 0, criadoEm: 1 },
    { id: "a1_p", alunoId: "a1", eventoId: "p", quer: true, acompanhantes: 0, criadoEm: 1 },
    { id: "a1_k", alunoId: "a1", eventoId: "k", quer: true, acompanhantes: 0, criadoEm: 1 },
    { id: "x_k", alunoId: "x", eventoId: "k", quer: true, acompanhantes: 0, criadoEm: 1 },
    { id: "a1_sumiu", alunoId: "a1", eventoId: "sumiu", quer: true, acompanhantes: 0, criadoEm: 1 }
  ];
  const r = juntarInscricoesAluno(eventos, pedidos, { alunos: [ana, kid, { ...bia, id: "x", status: "inativo" }], hoje: HOJE });
  assert.equal(r.mudou, false);
  assert.ok(eventos.every(e => e.inscritos.length === 0));
  assert.equal(r.apagar.length, 5);
});

test("id da inscrição é aluno_evento", () => {
  assert.equal(idInscricao("a1", "e9"), "a1_e9");
});

test("portal: junta o espelho com os pedidos ainda não processados", () => {
  const grade = { eventos: [
    { id: "e1", titulo: "Copa", tipo: "Campeonato", data: "2026-12-20", hora: "09:00", local: "", descricao: "", vagas: 2, ocupadas: 2 },
    { id: "e2", titulo: "Confra", tipo: "Confraternização", data: "2026-12-22", hora: "18:00", local: "", descricao: "", vagas: 50, ocupadas: 10 },
    { id: "e3", titulo: "Graduação", tipo: "Graduação", data: "2026-12-10", hora: "10:00", local: "", descricao: "", vagas: 50, ocupadas: 1 }
  ], eventosAbertos: ["e1", "e2"] };
  const meus = { e1: { inscrito: false, categoria: "Azul · Adulto", acompanhantes: 0 }, e3: { inscrito: true, categoria: "", acompanhantes: 0 } };
  const pedidos = [{ eventoId: "e2", quer: true, acompanhantes: 1 }];
  const l = eventosDoPortal(grade, meus, pedidos, HOJE);
  assert.deepEqual(l.map(e => [e.id, e.situacao, e.podeInscrever, e.restantes]), [
    ["e3", "inscrito", false, 49],
    ["e1", "esgotado", false, 0],
    ["e2", "enviado", true, 40]
  ]);
  assert.equal(l[1].categoria, "Azul · Adulto");
  assert.equal(l[2].acompanhantes, 1);
  // Botão da tela inicial: quantos dá para se inscrever ainda; se já está em tudo, "inscrito".
  assert.deepEqual(resumoBotaoEventos(l), { abertos: 0, inscrito: true });
  assert.deepEqual(resumoBotaoEventos(eventosDoPortal(grade, {}, [], HOJE)), { abertos: 1, inscrito: false });
  assert.deepEqual(resumoBotaoEventos([]), { abertos: 0, inscrito: false });
});

test("evento pago: espelho com o lote da vez, inscrição guarda o valor do lote e o aluno vê se já pagou", () => {
  const e = ev("e1", { tipo: "Seminário", pago: true, lotes: [{ valor: 80, ate: "2026-12-05" }, { valor: 100 }] });
  assert.equal(espelhoEventos({ eventos: [e] }, HOJE).eventos[0].preco, "R$ 80,00 · 1º lote até 05/12");
  juntarInscricoesAluno([e], [{ id: "a1_e1", alunoId: "a1", eventoId: "e1", quer: true, acompanhantes: 0, criadoEm: 1 }], { alunos: [ana], hoje: HOJE });
  assert.equal(e.detalhes.a1.valor, 80);
  assert.deepEqual(eventosDoAluno({ eventos: [e] }, ana, "2026-12-10").e1, { inscrito: true, categoria: "", acompanhantes: 0, pagou: false, valor: 80 });
  e.detalhes.a1.pago = true;
  const l = eventosDoPortal(espelhoEventos({ eventos: [e] }, HOJE), eventosDoAluno({ eventos: [e] }, ana, HOJE), [], HOJE);
  assert.deepEqual([l[0].pago, l[0].pagou, l[0].valor], [true, true, 80]);
});
