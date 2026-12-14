// Aluno que entra já graduado: datas da faixa e do último grau e as aulas feitas antes do sistema,
// para a contagem das Graduações continuar de onde parou (adulto e kids).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { aptidao, graduarAluno, datasDaGraduacao, corrigirDatasGraduacao } from "../js/logica/graduacao.js";

const HOJE = "2026-12-14";
const ck = (alunoId, ...datas) => datas.map(data => ({ alunoId, data }));

test("adulto: as aulas anteriores somam com as do sistema desde a faixa", () => {
  const a = { id: "a1", categoria: "adulto", status: "ativo", faixa: "azul", graus: 1, desdeFaixa: "2025-06-01", ultimaGraduacao: "2026-01-10", aulasAnteriores: 40 };
  assert.equal(aptidao(a, ck("a1", "2026-12-01", "2026-12-03", "2025-05-01"), HOJE).aulas, 42);
  assert.equal(aptidao({ ...a, aulasAnteriores: undefined }, ck("a1", "2026-12-01"), HOJE).aulas, 1);
});

test("kids: as aulas anteriores somam com as do sistema desde o último grau", () => {
  const k = { id: "k1", categoria: "kids", status: "ativo", faixa: "cinza-branca", graus: 2, nascimento: "2019-01-01", desdeFaixa: "2026-05-01", ultimaGraduacao: "2026-11-20", aulasAnteriores: 3 };
  assert.equal(aptidao(k, ck("k1", "2026-11-25", "2026-11-10"), HOJE).aulas, 4);
});

test("graduar zera as aulas anteriores quando a contagem recomeça (kids a cada grau; adulto na troca de faixa)", () => {
  const d = { graduacoes: [] };
  const k = { id: "k1", categoria: "kids", faixa: "cinza-branca", graus: 1, aulasAnteriores: 5 };
  graduarAluno(d, k, { tipo: "grau" }, HOJE);
  assert.equal(k.aulasAnteriores, undefined);
  const a = { id: "a1", categoria: "adulto", faixa: "azul", graus: 1, aulasAnteriores: 30 };
  graduarAluno(d, a, { tipo: "grau" }, HOJE);
  assert.equal(a.aulasAnteriores, 30);
  graduarAluno(d, { ...a, graus: 4 }, { tipo: "faixa", proxima: "roxa" }, HOJE);
  const b = { id: "a2", categoria: "adulto", faixa: "azul", graus: 4, aulasAnteriores: 30 };
  graduarAluno(d, b, { tipo: "faixa", proxima: "roxa" }, HOJE);
  assert.equal(b.aulasAnteriores, undefined);
});

test("formulário: datas e aulas vazias usam o padrão; sem grau, o último grau é a data da faixa", () => {
  assert.deepEqual(datasDaGraduacao({}, 0, HOJE, { desdeFaixa: HOJE, ultimaGraduacao: HOJE }), { desdeFaixa: HOJE, ultimaGraduacao: HOJE, aulasAnteriores: 0 });
  assert.deepEqual(datasDaGraduacao({ desdeFaixa: "2025-03-12", ultimaGraduacao: "2026-04-10", aulasAnteriores: "28" }, 2, HOJE),
    { desdeFaixa: "2025-03-12", ultimaGraduacao: "2026-04-10", aulasAnteriores: 28 });
  assert.equal(datasDaGraduacao({ desdeFaixa: "2025-03-12", ultimaGraduacao: "2026-04-10" }, 0, HOJE).ultimaGraduacao, "2025-03-12");
  assert.equal(datasDaGraduacao({ desdeFaixa: "2025-03-12" }, 2, HOJE).ultimaGraduacao, "2025-03-12");
});

test("formulário: data no futuro, grau antes da faixa e aulas fora do número dão erro", () => {
  assert.match(datasDaGraduacao({ desdeFaixa: "2027-01-01" }, 0, HOJE).erro, /faixa/);
  assert.match(datasDaGraduacao({ desdeFaixa: "2025-03-12", ultimaGraduacao: "2027-01-01" }, 1, HOJE).erro, /grau/);
  assert.match(datasDaGraduacao({ desdeFaixa: "2025-03-12", ultimaGraduacao: "2025-01-01" }, 1, HOJE).erro, /antes da faixa/);
  assert.match(datasDaGraduacao({ desdeFaixa: "2025-03-12", aulasAnteriores: "-2" }, 0, HOJE).erro, /aulas/i);
  assert.match(datasDaGraduacao({ desdeFaixa: "2025-03-12", aulasAnteriores: "1.5" }, 0, HOJE).erro, /aulas/i);
  assert.match(datasDaGraduacao({ desdeFaixa: "13/03/2025" }, 0, HOJE).erro, /faixa/);
});

test("editar: muda as datas e as aulas da ficha e a data do último registro de graduação, sem criar outro", () => {
  const d = { graduacoes: [{ alunoId: "a1", data: "2026-12-01", faixa: "azul", graus: 2 }, { alunoId: "x", data: "2026-12-05", faixa: "branca", graus: 0 }] };
  const a = { id: "a1", faixa: "azul", graus: 2, desdeFaixa: "2026-12-01", ultimaGraduacao: "2026-12-01" };
  corrigirDatasGraduacao(d, a, { desdeFaixa: "2025-03-12", ultimaGraduacao: "2026-04-10", aulasAnteriores: 28 });
  assert.deepEqual([a.desdeFaixa, a.ultimaGraduacao, a.aulasAnteriores], ["2025-03-12", "2026-04-10", 28]);
  assert.equal(d.graduacoes.length, 2);
  assert.equal(d.graduacoes[0].data, "2026-04-10");
  corrigirDatasGraduacao(d, a, { desdeFaixa: "2025-03-12", ultimaGraduacao: "2026-04-10", aulasAnteriores: 0 });
  assert.equal("aulasAnteriores" in a, false);
});

test("tela: Novo e Editar aluno pedem as datas e as aulas, com rótulo de adulto e de kids", async () => {
  const s = await readFile(new URL("../js/telas/alunos.js", import.meta.url), "utf8");
  for (const t of ['name="desdeFaixa"', 'name="ultimaGraduacao"', 'name="aulasAnteriores"', "Recebeu a faixa em", "Recebeu o último grau em",
    "datasDaGraduacao(", "corrigirDatasGraduacao(", "Aulas nesta faixa antes do sistema", "Aulas desde o último grau, antes do sistema"]) assert.ok(s.includes(t), t);
  assert.doesNotMatch(s, /desdeFaixa: hoje, ultimaGraduacao: hoje, status: "ativo"/);
});
