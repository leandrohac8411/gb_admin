// Portal do aluno: o painel mantém o espelho e junta os check-ins dos alunos. Plano 2026-11-25, tarefa 4.
import { test } from "node:test";
import assert from "node:assert/strict";
import { criarSincroniaPortal } from "../js/logica/portal-sincronia.js";

function cenario({ acessosNoBanco = [], aulasNoBanco = [], pendentes = [], salvarOk = true, gravacao = Promise.resolve(true) } = {}) {
  const gravados = [], apagadosCk = [];
  let salvou = 0, n = 0;
  const dados = {
    alunos: [
      { id: "a1", nome: "Ana", categoria: "adulto", status: "ativo", faixa: "azul", graus: 0, ultimaGraduacao: "2026-01-01", desdeFaixa: "2026-01-01", emailPortal: "ana@x.com" },
      { id: "a2", nome: "Bia", categoria: "adulto", status: "ativo", faixa: "branca", graus: 0, ultimaGraduacao: "2026-01-01", desdeFaixa: "2026-01-01" },
      { id: "k1", nome: "Lia", categoria: "kids", status: "ativo", faixa: "branca", graus: 0, emailPortal: "lia@x.com" }
    ],
    professores: [], turmas: [{ id: "t1", diaSemana: 3, horario: "12:30", programa: "GB1", categoria: "adulto", duracaoMin: 60 }],
    checkins: [], cronograma: [], config: { ancoras: [] }, modelosAula: []
  };
  const store = { dados, novoId: p => `${p}${++n}`, salvar: () => { salvou++; if (!salvarOk) return false; store.gravando = gravacao; return true; } };
  const nuvem = {
    gravarEspelho: async (m, colecao) => { gravados.push({ colecao, gravar: m.gravar.map(([id, o]) => [id, o]), apagar: m.apagar }); },
    lerAcessos: async () => acessosNoBanco,
    lerAulas: async () => aulasNoBanco,
    checkinsPendentes: async () => pendentes,
    apagarCheckinsAluno: async ids => { apagadosCk.push(...ids); }
  };
  const s = criarSincroniaPortal({ store, nuvem, hoje: "2026-11-25" });
  return { s, store, gravados, apagadosCk, salvou: () => salvou };
}
const da = (gravados, colecao) => gravados.filter(g => g.colecao === colecao);

test("aoAbrir grava a grade e o espelho só de quem tem e-mail (e é adulto)", async () => {
  const c = cenario();
  await c.s.aoAbrir();
  assert.deepEqual(da(c.gravados, "portalGrade")[0].gravar.map(([id]) => id), ["atual"]);
  assert.deepEqual(da(c.gravados, "portal")[0].gravar.map(([id]) => id), ["a1"]);
  assert.deepEqual(da(c.gravados, "acessos")[0].gravar, [["ana@x.com", { alunoId: "a1", nome: "Ana", ativo: true }]]);
});

test("salvar de novo sem mudança não grava nada", async () => {
  const c = cenario();
  await c.s.aoAbrir();
  const antes = c.gravados.length;
  await c.s.aposSalvar();
  assert.equal(c.gravados.slice(antes).reduce((t, g) => t + g.gravar.length + g.apagar.length, 0), 0);
});

test("trancar regrava o acesso com ativo false", async () => {
  const c = cenario();
  await c.s.aoAbrir();
  c.store.dados.alunos[0].status = "trancado";
  await c.s.aposSalvar();
  assert.deepEqual(da(c.gravados, "acessos").at(-1).gravar, [["ana@x.com", { alunoId: "a1", nome: "Ana", ativo: false }]]);
});

test("acesso que está no banco mas ninguém mais tem é apagado", async () => {
  const c = cenario({ acessosNoBanco: [{ id: "velho@x.com", alunoId: "zz", nome: "Saiu", ativo: true }] });
  await c.s.aoAbrir();
  assert.deepEqual(da(c.gravados, "acessos")[0].apagar, ["velho@x.com"]);
});

const pendente = { id: "a1_t1_2026-11-25", alunoId: "a1", turmaId: "t1", data: "2026-11-25", hora: "12:31", criadoEm: Date.parse("2026-11-25T12:31:00-03:00") };

test("check-ins dos alunos viram presença (origem aluno), salvam e são apagados", async () => {
  const c = cenario({ pendentes: [pendente] });
  await c.s.aoAbrir();
  assert.deepEqual(c.store.dados.checkins.map(x => [x.alunoId, x.origem]), [["a1", "aluno"]]);
  assert.ok(c.salvou() >= 1);
  assert.deepEqual(c.apagadosCk, ["a1_t1_2026-11-25"]);
  assert.equal(da(c.gravados, "portal")[0].gravar[0][1].presencas.length, 1, "o espelho já sai com a presença nova");
});

test("pendente só é apagado depois que o painel gravou de verdade", async () => {
  const recusou = cenario({ pendentes: [pendente], salvarOk: false });
  await recusou.s.aoAbrir();
  assert.deepEqual(recusou.apagadosCk, [], "salvar recusado (balde cheio): o check-in do aluno fica");
  const falhou = cenario({ pendentes: [pendente], gravacao: Promise.resolve(false) });
  await falhou.s.aoAbrir();
  assert.deepEqual(falhou.apagadosCk, [], "gravação falhou: o check-in do aluno fica");
});

test("aoAbrir grava quem participou de cada aula e apaga as aulas antigas que estavam no banco", async () => {
  const c = cenario({ pendentes: [pendente], aulasNoBanco: [{ id: "t1_2026-09-01" }] });
  await c.s.aoAbrir();
  const g = da(c.gravados, "portalAulas");
  assert.ok(g.some(x => x.gravar.some(([id, o]) => id === "t1_2026-11-25" && o.presentes.includes("Ana"))));
  assert.ok(g.some(x => x.apagar.includes("t1_2026-09-01")));
});

test("aoAbrir junta as inscrições em eventos pedidas pelo portal e só apaga depois de gravar", async () => {
  for (const ok of [true, false]) {
    const c = cenario({ gravacao: Promise.resolve(ok) });
    c.store.dados.eventos = [{ id: "e1", titulo: "Copa", tipo: "Campeonato", publico: "todos", data: "2026-12-20", hora: "09:00", vagas: 10, inscritos: [] }];
    const apagadas = [];
    const s = criarSincroniaPortal({ store: c.store, nuvem: {
      gravarEspelho: async () => {}, lerAcessos: async () => [], lerAulas: async () => [], checkinsPendentes: async () => [], apagarCheckinsAluno: async () => {},
      inscricoesPendentes: async () => [{ id: "a1_e1", alunoId: "a1", eventoId: "e1", quer: true, acompanhantes: 0, criadoEm: 1 }],
      apagarInscricoesAluno: async ids => { apagadas.push(...ids); }
    }, hoje: "2026-11-25" });
    await s.aoAbrir();
    assert.deepEqual(c.store.dados.eventos[0].inscritos, ["a1"]);
    assert.deepEqual(apagadas, ok ? ["a1_e1"] : [], ok ? "gravou: apaga o pedido" : "não gravou: o pedido fica para a próxima");
  }
});

test("a grade do portal leva os próximos eventos e o espelho do aluno, os dele", async () => {
  const c = cenario();
  c.store.dados.eventos = [{ id: "e1", titulo: "Copa", tipo: "Campeonato", publico: "todos", data: "2026-12-20", hora: "09:00", vagas: 10, inscritos: ["a1"] }];
  await c.s.aoAbrir();
  const grade = da(c.gravados, "portalGrade")[0].gravar[0][1], ana = da(c.gravados, "portal")[0].gravar[0][1];
  assert.deepEqual(grade.eventosAbertos, ["e1"]);
  assert.equal(grade.eventos[0].ocupadas, 1);
  assert.equal(ana.eventos.e1.inscrito, true);
});

test("painel aberto: inscrição que chega na hora entra na lista, uma de cada vez, e redesenha", async () => {
  const c = cenario();
  c.store.dados.eventos = [{ id: "e1", titulo: "Copa", tipo: "Campeonato", publico: "todos", data: "2026-12-20", hora: "09:00", vagas: 1, inscritos: [] }];
  let ouvinte = null, redesenhos = 0;
  const apagadas = [];
  const s = criarSincroniaPortal({ store: c.store, nuvem: {
    gravarEspelho: async () => {}, lerAcessos: async () => [], lerAulas: async () => [], checkinsPendentes: async () => [], apagarCheckinsAluno: async () => {},
    inscricoesPendentes: async () => [], apagarInscricoesAluno: async ids => { apagadas.push(...ids); },
    ouvirInscricoes: cb => { ouvinte = cb; return () => { ouvinte = null; }; }
  }, hoje: "2026-11-25" });
  const parar = s.ouvirInscricoes(() => { redesenhos++; });
  const pedido = id => ({ id: `${id}_e1`, alunoId: id, eventoId: "e1", quer: true, acompanhantes: 0, criadoEm: 1 });
  // Duas notificações seguidas com o mesmo pedido (o banco avisa de novo): entra uma vez só.
  const a = ouvinte([pedido("a1")]), b = ouvinte([pedido("a1"), pedido("a2")]);
  await Promise.all([a, b]);
  assert.deepEqual(c.store.dados.eventos[0].inscritos, ["a1"], "a2 chegou depois e não tinha mais vaga");
  assert.deepEqual([...new Set(apagadas)].sort(), ["a1_e1", "a2_e1"]);
  assert.ok(redesenhos >= 1);
  parar();
  assert.equal(ouvinte, null);
});
