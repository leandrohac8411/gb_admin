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
  const s = criarSincroniaPortal({ store, nuvem, hoje: "2026-11-25", academiaId: "gb" });
  return { s, store, nuvem, gravados, apagadosCk, salvou: () => salvou };
}
const da = (gravados, colecao) => gravados.filter(g => g.colecao === colecao);

test("aoAbrir grava a grade e o espelho só de quem tem e-mail (e é adulto)", async () => {
  const c = cenario();
  await c.s.aoAbrir();
  assert.deepEqual(da(c.gravados, "portalGrade")[0].gravar.map(([id]) => id), ["atual"]);
  assert.deepEqual(da(c.gravados, "portal")[0].gravar.map(([id]) => id), ["a1"]);
  assert.deepEqual(da(c.gravados, "acessos")[0].gravar, [["ana@x.com", { alunoId: "a1", nome: "Ana", ativo: true, academiaId: "gb", perfis: { a1: { nome: "Ana", kids: false } }, kids: [] }]]);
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
  assert.deepEqual(da(c.gravados, "acessos").at(-1).gravar, [["ana@x.com", { alunoId: "a1", nome: "Ana", ativo: false, academiaId: "gb", perfis: {}, kids: [] }]]);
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
    }, hoje: "2026-11-25", academiaId: "gb" });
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
  }, hoje: "2026-11-25", academiaId: "gb" });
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

// Multiacademia (plano 2026-12-05, Task 8): e-mail de aluno de outra academia é recusado pelo banco
// só naquele acesso; os outros gravam normalmente e o painel sabe qual e-mail está em uso.
test("acesso recusado pelo banco (e-mail já é de outra academia) não para os outros", async () => {
  const c = cenario();
  c.store.dados.alunos[1].emailPortal = "bia@x.com";
  const gravados = [];
  const s = criarSincroniaPortal({ store: c.store, academiaId: "gb", hoje: "2026-11-25", nuvem: {
    gravarEspelho: async (m, colecao) => {
      if (colecao === "acessos" && m.gravar.some(([id]) => id === "bia@x.com")) throw Object.assign(new Error("negado"), { code: "permission-denied" });
      gravados.push({ colecao, gravar: m.gravar.map(([id]) => id) });
    },
    lerAcessos: async () => [], lerAulas: async () => [], checkinsPendentes: async () => [], apagarCheckinsAluno: async () => {}
  } });
  await s.aoAbrir();
  assert.deepEqual(gravados.filter(g => g.colecao === "acessos").flatMap(g => g.gravar), ["ana@x.com"]);
  assert.deepEqual(s.emailsEmUso(), ["bia@x.com"]);
  // O espelho (portal) dos dois continua sendo gravado.
  assert.ok(gravados.some(g => g.colecao === "portal"));
});

test("ao abrir, o 'já paguei' do portal marca a mensalidade e o pedido é apagado depois de gravar", async () => {
  const c = cenario();
  c.store.dados.mensalidades = [{ id: "m1", alunoId: "a1", competencia: "2026-11", vencimento: "2026-11-10", valor: 280, pagoEm: null }];
  const apagados = [];
  const s = criarSincroniaPortal({ store: c.store, hoje: "2026-11-25", academiaId: "gb", nuvem: {
    gravarEspelho: async () => {}, lerAcessos: async () => [], lerAulas: async () => [], checkinsPendentes: async () => [], apagarCheckinsAluno: async () => {},
    avisosPagamentoPendentes: async () => [{ id: "a1_m1", alunoId: "a1", mensalidadeId: "m1", criadoEm: Date.UTC(2026, 10, 24, 15) }],
    apagarAvisosPagamento: async ids => { apagados.push(...ids); } } });
  await s.aoAbrir();
  assert.equal(c.store.dados.mensalidades[0].avisoPago, "2026-11-24");
  assert.deepEqual(apagados, ["a1_m1"]);
});

test("leitura dos 'já paguei' recusada (regras sem deploy) não impede o espelho", async () => {
  const c = cenario(), gravados = [];
  const s = criarSincroniaPortal({ store: c.store, hoje: "2026-11-25", academiaId: "gb", nuvem: {
    gravarEspelho: async (m, colecao) => { gravados.push(colecao); }, lerAcessos: async () => [], lerAulas: async () => [], checkinsPendentes: async () => [], apagarCheckinsAluno: async () => {},
    avisosPagamentoPendentes: async () => { throw Object.assign(new Error("negado"), { code: "permission-denied" }); } } });
  const erro = console.error; console.error = () => {};
  try { await s.aoAbrir(); } finally { console.error = erro; }
  assert.ok(gravados.includes("portal"));
});

// Portal do professor (plano 2026-12-08, tarefa 5).
test("professor com e-mail ganha acesso e espelho; a equipe vai sempre", async () => {
  const c = cenario();
  c.store.dados.professores = [{ id: "p1", nome: "Rafael", email: "Rafa@X.com ", programas: ["GB1"] }, { id: "p2", nome: "Camila", programas: ["GB1"] }];
  await c.s.aoAbrir();
  assert.deepEqual(da(c.gravados, "acessosEquipe")[0].gravar, [["rafa@x.com", { professorId: "p1", nome: "Rafael", ativo: true, academiaId: "gb" }]]);
  assert.deepEqual(da(c.gravados, "portalEquipe")[0].gravar.map(([id]) => id), ["atual"]);
  assert.deepEqual(da(c.gravados, "portalProfessor")[0].gravar.map(([id]) => id), ["p1"]);
});

test("sem professor com e-mail: só o espelho da equipe", async () => {
  const c = cenario();
  c.store.dados.professores = [{ id: "p2", nome: "Camila", programas: ["GB1"] }];
  await c.s.aoAbrir();
  assert.equal(da(c.gravados, "acessosEquipe").length, 0);
  assert.equal(da(c.gravados, "portalProfessor").length, 0);
  assert.equal(da(c.gravados, "portalEquipe").length, 1);
});

test("aoAbrir junta a troca de aula na escala, salva e apaga só as velhas", async () => {
  const c = cenario();
  c.store.dados.professores = [{ id: "p1", nome: "Rafael", programas: ["GB1"] }];
  c.store.dados.turmas[0].professorId = "p1";
  c.store.dados.aulasDadas = [];
  const apagadas = [];
  c.nuvem.trocasPendentes = async () => [{ id: "t1_2026-12-02", turmaId: "t1", data: "2026-12-02", de: "p1", para: null, em: 5 },
    { id: "t1_2026-08-05", turmaId: "t1", data: "2026-08-05", de: "p1", para: null, em: 1 }];
  c.nuvem.apagarTrocas = async ids => { apagadas.push(...ids); };
  await c.s.aoAbrir();
  assert.equal(c.store.dados.aulasDadas.find(x => x.id === "t1_2026-12-02").aberta, true);
  assert.ok(c.salvou() >= 1);
  assert.deepEqual(apagadas, ["t1_2026-08-05"]);
});

test("aoAbrir junta a presença do professor e apaga o pedido", async () => {
  const c = cenario();
  const apagados = [];
  c.nuvem.presencasProfessorPendentes = async () => [{ id: "t1_2026-11-25", turmaId: "t1", data: "2026-11-25", professorId: "p1", alunoIds: ["a2"], convidados: [{ nome: "João" }] }];
  c.nuvem.apagarPresencasProfessor = async ids => { apagados.push(...ids); };
  await c.s.aoAbrir();
  assert.ok(c.store.dados.checkins.some(x => x.alunoId === "a2" && x.origem === "professor"));
  assert.equal(c.store.dados.convidados.length, 1);
  assert.deepEqual(apagados, ["t1_2026-11-25"]);
});

test("regras sem as coleções novas (deploy pendente): o espelho do aluno continua", async () => {
  const c = cenario();
  c.nuvem.trocasPendentes = async () => { throw Object.assign(new Error("negado"), { code: "permission-denied" }); };
  c.nuvem.presencasProfessorPendentes = async () => { throw Object.assign(new Error("negado"), { code: "permission-denied" }); };
  await c.s.aoAbrir();
  assert.equal(da(c.gravados, "portal").length, 1);
});

test("rostos ainda chegando: o espelho espera (senão a foto do aluno sumiria do portal) e grava quando chegam", async () => {
  const c = cenario();
  c.store.rostosProntos = false;
  await c.s.aposSalvar();
  assert.equal(c.gravados.length, 0);
  c.store.rostosProntos = true;
  await c.s.aposSalvar();
  assert.ok(da(c.gravados, "portal").length);
});

test("dados ainda não confirmados pelo banco (cópia do aparelho): o espelho não grava nem apaga nada", async () => {
  const c = cenario({ acessosNoBanco: [{ id: "ana@x.com", alunoId: "a1", nome: "Ana", ativo: true, academiaId: "gb" }] });
  c.store.dadosConfirmados = false;
  c.store.dados.alunos = [];
  await c.s.aoAbrir();
  assert.deepEqual(c.gravados, []);
});

test("trava: nunca apaga mais da metade dos acessos de uma vez (cópia incompleta)", async () => {
  const banco = ["b@x.com", "c@x.com", "d@x.com", "e@x.com"].map((id, i) => ({ id, alunoId: `z${i}`, nome: "X", ativo: true, academiaId: "gb" }));
  const c = cenario({ acessosNoBanco: banco });
  await c.s.aoAbrir();
  for (const g of da(c.gravados, "acessos")) assert.deepEqual(g.apagar, []);
});

test("uma parte do espelho recusada não impede as outras (acessos da equipe continuam)", async () => {
  const c = cenario();
  c.store.dados.professores = [{ id: "p1", nome: "Prof", email: "prof@x.com", programas: [] }];
  const gravar = c.nuvem.gravarEspelho;
  c.nuvem.gravarEspelho = async (m, colecao) => { if (colecao === "portalGrade" || colecao === "portalEquipe") throw new Error("recusado"); return gravar(m, colecao); };
  await c.s.aoAbrir().catch(() => {});
  assert.deepEqual(da(c.gravados, "acessosEquipe")[0]?.gravar.map(([id]) => id), ["prof@x.com"]);
});

test("uma etapa da abertura falhando (check-ins pendentes) não impede o espelho de recriar os acessos", async () => {
  const c = cenario();
  c.nuvem.checkinsPendentes = async () => { throw new Error("recusado"); };
  await c.s.aoAbrir().catch(() => {});
  assert.deepEqual(da(c.gravados, "acessos")[0]?.gravar.map(([id]) => id), ["ana@x.com"]);
});

test("acesso de professor recusado pelo banco aparece em emailsEmUso (a ficha avisa)", async () => {
  const c = cenario();
  c.store.dados.professores = [{ id: "p1", nome: "Prof", email: "prof@x.com", programas: [] }];
  const gravar = c.nuvem.gravarEspelho;
  c.nuvem.gravarEspelho = async (m, colecao) => { if (colecao === "acessosEquipe") throw Object.assign(new Error("negado"), { code: "permission-denied" }); return gravar(m, colecao); };
  await c.s.aoAbrir();
  assert.ok(c.s.emailsEmUso().includes("prof@x.com"));
});

test("ficha do professor: aviso quando o banco recusa o e-mail do portal", async () => {
  const { readFile } = await import("node:fs/promises");
  const s = await readFile(new URL("../js/telas/gestao.js", import.meta.url), "utf8");
  assert.match(s, /emailsEmUso\?\.\(\)\.includes\(email\)\) \{ toast\(EM_USO_PROF\)/);
  assert.match(s, /e-mail recusado/);
});
