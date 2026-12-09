import { test } from "node:test";
import assert from "node:assert/strict";
import { mensalidadesQueFaltam, DIAS_VENCIMENTO, opcoesDeVencimento } from "../js/logica/lancamento.js";

const planos = [{ id: "Mensal", nome: "Mensal", meses: 1, valor: 280 }, { id: "Trimestral", nome: "Trimestral", meses: 3, valor: 750 },
  { id: "Professor", nome: "Professor", meses: 1, valor: 0 }];
const base = (alunos, mensalidades = [], config = { vencimentoPadrao: 10 }) => ({ alunos, mensalidades, planos, config });
const ana = { id: "a1", nome: "Ana", plano: "Mensal", valor: 250, status: "ativo", desde: "2026-03-01", vencimentoDia: 5 };

test("gera a do mês para o aluno ativo, com o valor e o dia de vencimento dele", () => {
  const [m, ...resto] = mensalidadesQueFaltam(base([ana]), "2026-12");
  assert.equal(resto.length, 0);
  assert.deepEqual(m, { id: "m-a1-2026-12", alunoId: "a1", competencia: "2026-12", vencimento: "2026-12-05", valor: 250,
    planoId: "Mensal", meses: 1, pagoEm: null, forma: null, auto: true });
});

test("não duplica: quem já tem lançamento no mês fica de fora", () => {
  const ms = [{ id: "x", alunoId: "a1", competencia: "2026-12", vencimento: "2026-12-05", valor: 250, pagoEm: null }];
  assert.deepEqual(mensalidadesQueFaltam(base([ana], ms), "2026-12"), []);
});

test("rodar de novo depois de gerar não cria outra", () => {
  const d = base([ana]);
  d.mensalidades.push(...mensalidadesQueFaltam(d, "2026-12"));
  assert.deepEqual(mensalidadesQueFaltam(d, "2026-12"), []);
});

test("quem está coberto por um trimestral de meses anteriores não recebe", () => {
  const ms = [{ id: "t", alunoId: "a1", competencia: "2026-11", meses: 3, vencimento: "2026-11-05", valor: 750, pagoEm: "2026-11-05" }];
  assert.deepEqual(mensalidadesQueFaltam(base([ana], ms), "2026-12"), []);
  assert.deepEqual(mensalidadesQueFaltam(base([ana], ms), "2027-01"), []);
  assert.equal(mensalidadesQueFaltam(base([ana], ms), "2027-02").length, 1);
});

test("plano trimestral vencido gera um novo lançamento de 3 meses", () => {
  const bia = { ...ana, id: "a2", plano: "Trimestral", valor: 700 };
  const ms = [{ id: "v", alunoId: "a2", competencia: "2026-09", meses: 3, vencimento: "2026-09-05", valor: 700, pagoEm: "2026-09-05" }];
  const [m] = mensalidadesQueFaltam(base([bia], ms), "2026-12");
  assert.equal(m.meses, 3);
  assert.equal(m.valor, 700);
  assert.equal(m.planoId, "Trimestral");
});

test("fica de fora: trancado, valor zero (professor) e quem entrou depois do mês", () => {
  const alunos = [{ ...ana, id: "t1", status: "trancado" }, { ...ana, id: "p1", plano: "Professor", valor: 0 },
    { ...ana, id: "n1", desde: "2027-01-03" }];
  assert.deepEqual(mensalidadesQueFaltam(base(alunos), "2026-12"), []);
});

test("sem dia próprio usa o padrão da academia; dia 31 em fevereiro vira o último dia", () => {
  const sem = { ...ana, vencimentoDia: undefined };
  assert.equal(mensalidadesQueFaltam(base([sem], [], { vencimentoPadrao: 15 }), "2026-12")[0].vencimento, "2026-12-15");
  assert.equal(mensalidadesQueFaltam(base([sem], [], {}), "2026-12")[0].vencimento, "2026-12-10");
  assert.equal(mensalidadesQueFaltam(base([{ ...ana, vencimentoDia: 31 }]), "2027-02")[0].vencimento, "2027-02-28");
});

test("aluno de exemplo gera mensalidade de exemplo (sai junto ao apagar os exemplos)", () => {
  const [m] = mensalidadesQueFaltam(base([{ ...ana, exemplo: true }]), "2026-12");
  assert.equal(m.exemplo, true);
});

test("desligado nas Configurações: não gera nada", () => {
  assert.deepEqual(mensalidadesQueFaltam(base([ana], [], { gerarMensalidades: false }), "2026-12"), []);
});

test("lançamento antigo sem o campo meses vale pelo plano do aluno (trimestral não é cobrado de novo)", () => {
  const bia = { ...ana, id: "a2", plano: "Trimestral", valor: 700 };
  const ms = [{ id: "v", alunoId: "a2", competencia: "2026-11", vencimento: "2026-11-05", valor: 700, pagoEm: "2026-11-05" }];
  assert.deepEqual(mensalidadesQueFaltam(base([bia], ms), "2026-12"), []);
  assert.equal(mensalidadesQueFaltam(base([bia], ms), "2027-02").length, 1);
  assert.equal(mensalidadesQueFaltam(base([ana], [{ ...ms[0], alunoId: "a1" }]), "2026-12").length, 1, "mensal antigo continua valendo 1 mês");
});

test("plano de vários meses sem nenhum lançamento anterior não é gerado (fica para lançar à mão)", () => {
  const bia = { ...ana, id: "a2", plano: "Trimestral", valor: 700 };
  assert.deepEqual(mensalidadesQueFaltam(base([bia], [{ id: "o", alunoId: "zz", competencia: "2026-11", vencimento: "2026-11-05", valor: 1 }]), "2026-12"), []);
});

test("dias de vencimento: início, meio e fim do mês (5, 10, 25)", () => {
  assert.deepEqual(DIAS_VENCIMENTO, [5, 10, 25]);
  assert.deepEqual(opcoesDeVencimento(10), [5, 10, 25]);
  assert.deepEqual(opcoesDeVencimento(undefined), [5, 10, 25]);
});

test("aluno antigo com outro dia (15) mantém o dia dele como opção", () => {
  assert.deepEqual(opcoesDeVencimento(15), [5, 10, 15, 25]);
  assert.deepEqual(opcoesDeVencimento(40), [5, 10, 25], "dia inválido não vira opção");
});
