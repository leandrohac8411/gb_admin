import { test } from "node:test";
import assert from "node:assert/strict";
import { podeTerAcessoProfessor, espelhoAcessoProfessor, espelhoEquipe, etiquetasDoAluno, espelhoProfessor, juntarTrocas, juntarPresencasProfessor } from "../js/logica/portal-equipe.js";
import { donoDaAula } from "../js/logica/escala.js";

const HOJE = "2026-12-08"; // terça
let n = 0;
const novoId = p => `${p}${++n}`;
const base = () => ({
  config: { academia: { nome: "GB Sobradinho" }, ancoras: [] }, cronograma: [],
  professores: [{ id: "p1", nome: "Rafael", programas: ["GB1", "GB2"], email: "rafa@x.com", valorAula: 50 },
    { id: "p2", nome: "Camila", programas: ["GB1", "GB2", "Kids"], valorAula: 60 }, { id: "p3", nome: "Bruno", programas: ["Kids"] }],
  turmas: [{ id: "t1", diaSemana: 2, horario: "19:00", programa: "GB1", professorId: "p1" },
    { id: "t3", diaSemana: 6, horario: "10:00", programa: "Kids", categoria: "kids", professorId: "p3" }],
  alunos: [{ id: "a1", nome: "Ana", faixa: "azul", graus: 1, categoria: "adulto", status: "ativo", valor: 200, plano: "Mensal", telefone: "61", cpf: "1", desdeFaixa: "2026-01-01", ultimaGraduacao: "2026-01-01", nascimento: "1990-12-10" },
    { id: "a2", nome: "Beto", faixa: "branca", graus: 0, categoria: "adulto", status: "ativo", desdeFaixa: "2026-11-01" },
    { id: "k1", nome: "Kauã", faixa: "cinza", graus: 0, categoria: "kids", status: "ativo", autorizaImagem: true, desdeFaixa: "2026-06-01", ultimaGraduacao: "2026-06-01" },
    { id: "a9", nome: "Saiu", faixa: "branca", graus: 0, categoria: "adulto", status: "inativo" }],
  checkins: [{ id: "c1", alunoId: "a1", turmaId: "t1", data: "2026-11-24" }, { id: "c2", alunoId: "k1", turmaId: "t3", data: "2026-12-05" }],
  aulasDadas: [], convidados: [], prospects: []
});

test("acesso do professor: só com e-mail válido, levando a academia", () => {
  assert.equal(podeTerAcessoProfessor({ email: "rafa@x.com" }), true);
  assert.equal(podeTerAcessoProfessor({ email: "" }), false);
  assert.deepEqual(espelhoAcessoProfessor({ id: "p1", nome: "Rafael" }, "gb"), { professorId: "p1", nome: "Rafael", ativo: true, academiaId: "gb" });
});

test("espelho da equipe: sem valor por aula nem e-mail; escala só com as exceções da janela", () => {
  const d = base();
  d.aulasDadas = [{ id: "t1_2026-12-15", turmaId: "t1", data: "2026-12-15", aberta: true },
    { id: "t1_2026-12-01", turmaId: "t1", data: "2026-12-01", professorId: "p2" },
    { id: "t1_2026-08-25", turmaId: "t1", data: "2026-08-25", professorId: "p2" },
    { id: "t1_2026-12-22", turmaId: "t1", data: "2026-12-22", contar: true }];
  const e = espelhoEquipe(d, HOJE);
  assert.deepEqual(e.professores.p1, { nome: "Rafael", programas: ["GB1", "GB2"] });
  assert.ok(!JSON.stringify(e).includes("valorAula") && !JSON.stringify(e).includes("rafa@x.com"));
  assert.deepEqual(e.escala, { "t1_2026-12-15": null, "t1_2026-12-01": "p2" });
  assert.equal(e.turmas.t3.categoria, "kids");
  assert.equal(e.academia.nome, "GB Sobradinho");
});

test("etiquetas: sumido só depois de 14 dias; primeira aula; aniversário na semana", () => {
  const d = base();
  assert.ok(etiquetasDoAluno(d.alunos[0], [{ alunoId: "a1", data: "2026-11-23" }], HOJE).includes("sumido"));
  assert.ok(!etiquetasDoAluno(d.alunos[0], [{ alunoId: "a1", data: "2026-11-24" }], HOJE).includes("sumido"));
  assert.ok(etiquetasDoAluno(d.alunos[1], [], HOJE).includes("primeira"));
  assert.ok(!etiquetasDoAluno(d.alunos[1], [], HOJE).includes("sumido"));
  assert.ok(etiquetasDoAluno(d.alunos[0], d.checkins, HOJE).includes("aniversario"));
  assert.ok(!etiquetasDoAluno({ ...d.alunos[0], nascimento: "1990-12-20" }, d.checkins, HOJE).includes("aniversario"));
});

test("espelho do professor: só a categoria que ele dá, sem dado pessoal sensível", () => {
  const d = base();
  const kids = espelhoProfessor(d, d.professores[2], HOJE);
  assert.deepEqual(Object.keys(kids.alunos), ["k1"]);
  const adulto = espelhoProfessor(d, d.professores[0], HOJE);
  assert.deepEqual(Object.keys(adulto.alunos).sort(), ["a1", "a2"]);
  for (const a of Object.values(adulto.alunos)) for (const k of ["valor", "plano", "telefone", "cpf", "nascimento"]) assert.equal(a[k], undefined, k);
  assert.deepEqual(adulto.presencas, { "t1_2026-11-24": ["a1"] });
  assert.equal(kids.alunos.k1.autorizaImagem, true);
});

test("professor sem programas vê os alunos da categoria das turmas dele", () => {
  const d = base();
  d.professores[0].programas = undefined;
  assert.deepEqual(Object.keys(espelhoProfessor(d, d.professores[0], HOJE).alunos).sort(), ["a1", "a2"]);
});

test("juntar trocas: em aberto deixa a aula sem dono e guarda quem trocou; repetir não muda", () => {
  const d = base();
  const trocas = [{ id: "t1_2026-12-15", turmaId: "t1", data: "2026-12-15", de: "p1", para: null, em: 1000 }];
  assert.equal(juntarTrocas(d, trocas, HOJE).mudou, true);
  assert.equal(donoDaAula(d, "t1", "2026-12-15"), null);
  assert.equal(d.aulasDadas[0].trocadoPor, "p1");
  assert.equal(d.aulasDadas[0].trocadoEm, 1000);
  assert.equal(juntarTrocas(d, trocas, HOJE).mudou, false);
  const pegou = [{ ...trocas[0], de: "p2", para: "p2", em: 2000 }];
  assert.equal(juntarTrocas(d, pegou, HOJE).mudou, true);
  assert.equal(donoDaAula(d, "t1", "2026-12-15"), "p2");
});

test("juntar trocas: turma apagada ou dia errado é ignorado; troca velha é apagada", () => {
  const d = base();
  const r = juntarTrocas(d, [{ id: "zz_2026-12-15", turmaId: "zz", data: "2026-12-15", de: "p1", para: null, em: 1 },
    { id: "t1_2026-12-16", turmaId: "t1", data: "2026-12-16", de: "p1", para: null, em: 1 },
    { id: "t1_2026-09-01", turmaId: "t1", data: "2026-09-01", de: "p1", para: "p2", em: 1 }], HOJE);
  assert.equal(d.aulasDadas.filter(x => x.data >= "2026-12-01").length, 0);
  assert.deepEqual(r.apagar, ["t1_2026-09-01"]);
});

test("juntar presenças do professor: não duplica quem a recepção já marcou; convidado uma vez", () => {
  const d = base();
  d.checkins.push({ id: "c9", alunoId: "a1", turmaId: "t1", data: HOJE, origem: "rosto" });
  const pedido = { id: `t1_${HOJE}`, turmaId: "t1", data: HOJE, professorId: "p1", alunoIds: ["a1", "a2", "naoexiste"], convidados: [{ nome: "João" }] };
  const r = juntarPresencasProfessor(d, [pedido], novoId, HOJE);
  assert.equal(r.mudou, true);
  assert.deepEqual(r.apagar, [`t1_${HOJE}`]);
  const doDia = d.checkins.filter(c => c.data === HOJE);
  assert.deepEqual(doDia.map(c => c.alunoId).sort(), ["a1", "a2"]);
  assert.equal(doDia.find(c => c.alunoId === "a2").origem, "professor");
  assert.equal(doDia.find(c => c.alunoId === "a2").hora, "19:00");
  assert.equal(juntarPresencasProfessor(d, [pedido], novoId, HOJE).mudou, false);
  assert.equal(d.convidados.length, 1);
});

test("juntar presenças: turma inexistente é ignorada mas o pedido é apagado", () => {
  const d = base();
  const r = juntarPresencasProfessor(d, [{ id: "zz_2026-12-08", turmaId: "zz", data: HOJE, professorId: "p1", alunoIds: ["a1"], convidados: [] }], novoId, HOJE);
  assert.equal(r.mudou, false);
  assert.deepEqual(r.apagar, ["zz_2026-12-08"]);
});

test("juntar presenças: 3ª aula do convidado cria o prospect", () => {
  const d = base();
  d.convidados = [{ id: "x1", nome: "João", turmaId: "t1", data: "2026-11-24" }, { id: "x2", nome: "João", turmaId: "t1", data: "2026-12-01" }];
  juntarPresencasProfessor(d, [{ id: `t1_${HOJE}`, turmaId: "t1", data: HOJE, professorId: "p1", alunoIds: [], convidados: [{ nome: "joão" }] }], novoId, HOJE);
  assert.equal(d.prospects.length, 1);
  assert.equal(d.prospects[0].origem, "Convidado");
});

test("espelho do professor leva o feedback das aulas dele (só totais, sem quem respondeu)", () => {
  const d = base();
  d.alunos.push({ id: "a3", nome: "Caio", categoria: "adulto", status: "ativo" });
  d.avaliacoesAula = ["a1", "a2", "a3"].map(a => ({ id: `t1_2026-12-08_${a}`, turmaId: "t1", data: "2026-12-08", alunoId: a, tecnicas: { Raspagem: "bem" }, dificuldade: 3 }));
  const f = espelhoProfessor(d, d.professores[0], HOJE).feedback;
  assert.deepEqual(f, { "t1_2026-12-08": { respostas: 3, tecnicas: [{ nome: "Raspagem", bem: 3, asvezes: 0, nao: 0 }], notas: { 1: 0, 2: 0, 3: 3, 4: 0, 5: 0 }, media: 3, dificil: [], comentarios: [] } });
  assert.ok(!JSON.stringify(f).includes("a1"), "sem quem respondeu");
  assert.deepEqual(espelhoProfessor(d, d.professores[1], HOJE).feedback, {});
});
