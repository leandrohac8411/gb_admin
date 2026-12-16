// Avaliação com estrelas pelo professor: adulto semanal (posições + frase), kids mensal (comportamento + treino).
import { test } from "node:test";
import assert from "node:assert/strict";
import { POSICOES_ADULTO, POSICOES_KIDS, posicoesDa, semanaDe, idAvaliacao, avaliacaoValida, paraAvaliarSemana, paraAvaliarMes,
  evolucaoPosicoes, juntarAvaliacoesKids } from "../js/logica/avaliacao-professor.js";

test("listas padrão no estilo do GB App; a academia troca em Configurações", () => {
  assert.ok(POSICOES_ADULTO.includes("Guarda fechada por cima") && POSICOES_ADULTO.includes("50/50 ataque"));
  assert.ok(POSICOES_KIDS.length >= 5);
  assert.deepEqual(posicoesDa({}, "adulto"), POSICOES_ADULTO);
  assert.deepEqual(posicoesDa({ posicoes: { kids: ["Rolamento", " ", "Guarda"] } }, "kids"), ["Rolamento", "Guarda"]);
});

test("semana começa na segunda; id junta aluno, período e professor", () => {
  assert.equal(semanaDe("2026-12-14"), "2026-12-14");
  assert.equal(semanaDe("2026-12-20"), "2026-12-14");
  assert.equal(semanaDe("2026-12-13"), "2026-12-07");
  assert.equal(idAvaliacao("a1", "2026-12-14", "p1"), "a1_2026-12-14_p1");
});

test("validação: estrelas de 1 a 5, nomes curtos, comentário até 300; vazio não vale", () => {
  const ok = { alunoId: "a1", tipo: "semana", periodo: "2026-12-14", posicoes: { "Guarda aberta": 4 }, comentario: "Boa semana" };
  assert.equal(avaliacaoValida(ok), "");
  assert.match(avaliacaoValida({ ...ok, posicoes: {}, comentario: "" }), /estrela|frase/i);
  assert.equal(avaliacaoValida({ ...ok, posicoes: {}, comentario: "Só a frase" }), "");
  assert.match(avaliacaoValida({ ...ok, posicoes: { "Guarda aberta": 6 } }), /1 a 5/);
  assert.match(avaliacaoValida({ ...ok, comentario: "x".repeat(301) }), /300/);
  assert.match(avaliacaoValida({ ...ok, tipo: "mes", periodo: "2026-12", comportamento: { respeito: 0 } }), /1 a 5/);
  assert.equal(avaliacaoValida({ alunoId: "k1", tipo: "mes", periodo: "2026-12", comportamento: { respeito: 5, disciplina: 4, atencao: 4, coleguismo: 5 } }), "");
  assert.match(avaliacaoValida({ ...ok, periodo: "2026-12-15" }), /período|semana/i);
});

const estado = {
  eu: { id: "p1" },
  alunos: { a1: { nome: "Bruno", categoria: "adulto", status: "ativo" }, a2: { nome: "Ana", categoria: "adulto", status: "ativo" },
    a3: { nome: "Caio", categoria: "adulto", status: "ativo" }, k1: { nome: "Lia", categoria: "kids", status: "ativo" }, k2: { nome: "Davi", categoria: "kids", status: "ativo" },
    k3: { nome: "Ivo", categoria: "kids", status: "trancado" } },
  espelho: { presencas: { "t1_2026-12-15": ["a1", "k1"], "t1_2026-12-10": ["a3"], "t2_2026-12-16": ["a1"] } },
  pedidos: [{ id: "t1_2026-12-17", alunoIds: ["a2"] }]
};

test("semana: adultos que treinaram na semana com ele, com quantas aulas, e quem já foi avaliado", () => {
  const l = paraAvaliarSemana(estado, "2026-12-17", [{ alunoId: "a2", tipo: "semana", periodo: "2026-12-14" }]);
  assert.deepEqual(l.map(a => [a.id, a.aulas, a.feita]), [["a1", 2, false], ["a2", 1, true]]);
});

test("mês: crianças ativas que treinaram com ele nos últimos 30 dias, quem falta avaliar primeiro", () => {
  const e = { ...estado, espelho: { presencas: { "t1_2026-12-15": ["k1"], "t1_2026-11-20": ["k2"], "t1_2026-10-01": ["k1"] } }, pedidos: [] };
  const l = paraAvaliarMes(e, "2026-12-17", [{ alunoId: "k2", tipo: "mes", periodo: "2026-12" }]);
  assert.deepEqual(l.map(a => [a.id, a.feita]), [["k1", false], ["k2", true]]);
});

test("mês: a criança da turma de outro professor (Mini Campeões × Kids) fica de fora; a da chamada dele entra", () => {
  const e = { ...estado, espelho: { presencas: { "tk_2026-12-15": ["k1"], "tm_2026-12-15": ["k2"] } }, pedidos: [{ id: "tm_2026-12-16", alunoIds: ["k3"] }],
    alunos: { ...estado.alunos, k3: { nome: "Ivo", categoria: "kids", status: "ativo" } },
    dono: turmaId => (turmaId === "tm" ? "p2" : "p1") };
  assert.deepEqual(paraAvaliarMes(e, "2026-12-17").map(a => a.id), ["k3", "k1"]);
});

test("evolução: última nota por posição e se subiu ou caiu desde a anterior", () => {
  const v = evolucaoPosicoes([
    { periodo: "2026-12-07", posicoes: { "Guarda aberta": 3, "Costas ataque": 4 } },
    { periodo: "2026-12-14", posicoes: { "Guarda aberta": 4 } },
    { periodo: "2026-11-30", posicoes: { "Costas ataque": 5 } }
  ]);
  assert.deepEqual(v, [{ nome: "Guarda aberta", nota: 4, antes: 3, quando: "2026-12-14" }, { nome: "Costas ataque", nota: 4, antes: 5, quando: "2026-12-07" }]);
});

test("painel: a mensal dos kids entra nas avaliações da ficha (substitui a do mesmo mês e professor)", () => {
  const d = { avaliacoes: [{ id: "v1", alunoId: "k1", mes: "2026-11", notas: { respeito: 3 } }] };
  const doc = { id: "k1_2026-12_p1", alunoId: "k1", professorId: "p1", professorNome: "Rafa", tipo: "mes", periodo: "2026-12",
    comportamento: { respeito: 5, disciplina: 4, atencao: 4, coleguismo: 5 }, comentarioComportamento: "Ótimo", posicoes: { Guarda: 4 }, comentario: "Evoluiu" };
  assert.equal(juntarAvaliacoesKids(d, [doc, { ...doc, id: "a1_2026-12-14_p1", tipo: "semana" }]).mudou, true);
  const v = d.avaliacoes.find(x => x.id === "k1_2026-12_p1");
  assert.deepEqual([v.mes, v.notas.respeito, v.obs, v.posicoes.Guarda, v.obsTreino, v.origem, v.professorNome], ["2026-12", 5, "Ótimo", 4, "Evoluiu", "professor", "Rafa"]);
  assert.equal(d.avaliacoes.length, 2);
  assert.equal(juntarAvaliacoesKids(d, [doc]).mudou, false);
});

test("telas: professor avalia (Semana | Mês), aluno vê em Evolução › Professor, painel junta e configura as posições", async () => {
  const { readFile } = await import("node:fs/promises");
  const ler = p => readFile(new URL(`../${p}`, import.meta.url), "utf8");
  const av = await ler("js/professor/telas/avaliar.js");
  for (const t of ["Comportamento no tatame", "Treino", "salvarAvaliacao", "avaliacaoValida", "#avaliar/mes", "#avaliar/semana"]) assert.ok(av.includes(t), t);
  assert.match(await ler("js/professor/app.js"), /"avaliar"\]/);
  assert.match(await ler("js/professor/telas/inicio.js"), /irPara\("avaliar", "semana"\)/);
  assert.match(await ler("js/professor/nuvem.js"), /export const salvarAvaliacao = v =>/);
  assert.match(await ler("js/aluno/nuvem.js"), /export const ouvirAvaliacoesProfessor = \(alunoId, cb, erro\) =>/);
  assert.match(await ler("js/aluno/estado.js"), /ouvirAvaliacoesProfessor\(acesso\.alunoId/);
  assert.match(await ler("js/aluno/telas/evolucao.js"), /\["professor", "Professor"\]/);
  assert.match(await ler("js/logica/portal-sincronia.js"), /juntarAvaliacoesKids\(store\.dados, lista\)/);
  assert.match(await ler("js/telas/index.js"), /portal\.ouvirAvaliacoesKids\(/);
  assert.match(await ler("js/logica/portal-equipe.js"), /posicoes: \{ adulto: posicoesDa\(d\.config, "adulto"\), kids: posicoesDa\(d\.config, "kids"\) \}/);
  assert.match(await ler("js/telas/admin.js"), /id="cf-pos-\$\{cat\}"/);
  assert.match(await ler("js/telas/aluno.js"), /avaliacoesDoAluno\(a\.id\)/);
});

test("semana: só conta as aulas que ele deu (aula de outro professor, ou trocada, fica de fora)", () => {
  const e = { ...estado, espelho: { presencas: { "t1_2026-12-15": ["a1"], "t7_2026-12-15": ["a3"], "t1_2026-12-16": ["a2"] } }, pedidos: [],
    dono: (turmaId, data) => (turmaId === "t7" ? "p2" : data === "2026-12-16" ? "p2" : "p1") };
  assert.deepEqual(paraAvaliarSemana(e, "2026-12-17").map(a => a.id), ["a1"]);
});
