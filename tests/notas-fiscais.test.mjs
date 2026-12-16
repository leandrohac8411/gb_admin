// Notas fiscais: as mensalidades pagas no mês, prontas para emitir no Emissor Nacional ou mandar ao contador.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { notasDoMes, resumoDasNotas, textoDaNota, planilhaDasNotas, marcarEmitida, desmarcarEmitida } from "../js/logica/notas-fiscais.js";

const alunos = [
  { id: "a1", nome: "Bruno Exemplo", categoria: "adulto", cpf: "52998224725" },
  { id: "k1", nome: "Theo Exemplo", categoria: "kids", responsavel: { nome: "Carla Exemplo", cpf: "11144477735" } },
  { id: "a2", nome: "Sem Cpf", categoria: "adulto" }
];
const mensalidades = [
  { id: "m1", alunoId: "a1", competencia: "2026-12", valor: 180, pagoEm: "2026-12-05", forma: "pix", meses: 1 },
  { id: "m2", alunoId: "k1", competencia: "2026-12", valor: 150, pagoEm: "2026-12-02", forma: "cartao", meses: 1 },
  { id: "m3", alunoId: "a2", competencia: "2026-12", valor: 180, pagoEm: "2026-12-10", forma: "dinheiro", meses: 1 },
  { id: "m4", alunoId: "a1", competencia: "2026-12", valor: 520, pagoEm: "2026-11-30", forma: "pix", meses: 3 },
  { id: "m5", alunoId: "a1", competencia: "2026-12", valor: 180, pagoEm: null },
  { id: "m6", alunoId: "a1", competencia: "2026-12", valor: 0, pagoEm: "2026-12-06" },
  { id: "m7", alunoId: "a1", competencia: "2026-12", valor: 100, pagoEm: "2026-12-07", tipo: "matricula", forma: "pix" }
];
const d = { alunos, mensalidades };

test("o mês é o do pagamento; sem pagamento ou valor zero fica fora; por data", () => {
  const l = notasDoMes(d, "2026-12");
  assert.deepEqual(l.map(x => x.id), ["m2", "m1", "m7", "m3"]);
  assert.deepEqual(notasDoMes(d, "2026-11").map(x => x.id), ["m4"]);
});

test("tomador: o aluno adulto ou o responsável do kids, com CPF formatado; descrição pronta", () => {
  const [kids, adulto, taxa, semCpf] = notasDoMes(d, "2026-12");
  assert.equal(kids.tomador.nome, "Carla Exemplo");
  assert.equal(kids.tomador.cpf, "111.444.777-35");
  assert.equal(kids.descricao, "Mensalidade de jiu-jítsu — Dezembro 2026 — aluno Theo Exemplo");
  assert.equal(adulto.tomador.cpf, "529.982.247-25");
  assert.equal(taxa.descricao, "Taxa de matrícula — jiu-jítsu — aluno Bruno Exemplo");
  assert.equal(semCpf.semCpf, true);
  assert.equal(adulto.semCpf, false);
  assert.equal(notasDoMes(d, "2026-11")[0].descricao, "Plano de 3 meses de jiu-jítsu a partir de Dezembro 2026 — aluno Bruno Exemplo");
});

test("resumo: a emitir (quantas e valor), emitidas e sem CPF", () => {
  const l = notasDoMes({ alunos, mensalidades: mensalidades.map(m => (m.id === "m1" ? { ...m, nota: { emitidaEm: "2026-12-06", numero: "123" } } : m)) }, "2026-12");
  assert.deepEqual(resumoDasNotas(l), { aEmitir: 3, valorAEmitir: 430, emitidas: 1, semCpf: 1 });
});

test("texto para colar no Emissor Nacional", () => {
  const [kids] = notasDoMes(d, "2026-12");
  assert.equal(textoDaNota(kids), "Tomador: Carla Exemplo\nCPF: 111.444.777-35\nDescrição: Mensalidade de jiu-jítsu — Dezembro 2026 — aluno Theo Exemplo\nValor: R$ 150,00\nData do pagamento: 02/12/2026");
  const sem = notasDoMes(d, "2026-12")[3];
  assert.match(textoDaNota(sem), /^CPF: falta cadastrar na ficha/m);
});

test("planilha para o contador: cabeçalho e uma linha por pagamento", () => {
  const linhas = planilhaDasNotas(notasDoMes(d, "2026-12"));
  assert.deepEqual(linhas[0], ["Data do pagamento", "Tomador", "CPF", "Aluno", "Descrição", "Valor", "Forma", "Nota emitida", "Número da nota"]);
  assert.deepEqual(linhas[1], ["02/12/2026", "Carla Exemplo", "111.444.777-35", "Theo Exemplo", "Mensalidade de jiu-jítsu — Dezembro 2026 — aluno Theo Exemplo", "150,00", "cartao", "não", ""]);
  assert.equal(linhas.length, 5);
});

test("marcar e desmarcar emitida", () => {
  const m = { id: "x" };
  marcarEmitida(m, " 456 ", "2026-12-16");
  assert.deepEqual(m.nota, { emitidaEm: "2026-12-16", numero: "456" });
  marcarEmitida(m, "", "2026-12-16");
  assert.deepEqual(m.nota, { emitidaEm: "2026-12-16", numero: "" });
  desmarcarEmitida(m);
  assert.equal("nota" in m, false);
});

test("tela: Financeiro tem a visão Notas fiscais", async () => {
  const s = await readFile(new URL("../js/telas/financeiro.js", import.meta.url), "utf8");
  for (const t of ["\"Notas fiscais\"", "Copiar dados", "Marcar emitida", "Baixar planilha do mês", "notasDoMes("]) assert.ok(s.includes(t), t);
});

test("marcar várias de uma vez: só as escolhidas que ainda não têm nota, sem número", async () => {
  const { marcarVariasEmitidas } = await import("../js/logica/notas-fiscais.js");
  const ms = [{ id: "x1" }, { id: "x2", nota: { emitidaEm: "2026-12-01", numero: "9" } }, { id: "x3" }, { id: "x4" }];
  assert.equal(marcarVariasEmitidas(ms, ["x1", "x2", "x3", "nao-existe"], "2026-12-16"), 2);
  assert.deepEqual(ms.map(m => m.nota || null), [{ emitidaEm: "2026-12-16", numero: "" }, { emitidaEm: "2026-12-01", numero: "9" }, { emitidaEm: "2026-12-16", numero: "" }, null]);
});

test("tela: caixas para escolher várias notas e marcar todas de uma vez", async () => {
  const s = await readFile(new URL("../js/telas/financeiro.js", import.meta.url), "utf8");
  for (const t of ["data-nf-sel", "nf-todos", "Marcar emitidas", "marcarVariasEmitidas("]) assert.ok(s.includes(t), t);
});
