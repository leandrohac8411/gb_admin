import { test } from "node:test";
import assert from "node:assert/strict";
import { chaveNome, nomesRecentes, registrarConvidados, prospectsDeConvidados } from "../js/logica/convidados.js";

let n = 0;
const novoId = p => `${p}${++n}`;
const base = () => ({ convidados: [], prospects: [{ id: "r3", nome: "Patrícia Moura", etapa: "experimental", experimental: { data: "2026-12-05", turmaId: "t3" } }] });

test("chave do nome: sem acento, minúsculas e espaços colapsados", () => {
  assert.equal(chaveNome("  João   Silva "), "joao silva");
  assert.equal(chaveNome("JOÃO SILVA"), chaveNome("joao silva"));
});

test("mesmo nome (grafia diferente) na mesma aula grava uma vez só", () => {
  const d = base();
  const r = registrarConvidados(d, { turmaId: "t1", data: "2026-12-01", convidados: [{ nome: "João  Silva" }, { nome: "joao silva" }, { nome: "  " }] }, novoId);
  assert.equal(r, 1);
  assert.equal(d.convidados.length, 1);
  assert.equal(d.convidados[0].nome, "João Silva");
  // o mesmo pedido de novo (recepção e professor) não duplica
  assert.equal(registrarConvidados(d, { turmaId: "t1", data: "2026-12-01", convidados: [{ nome: "Joao Silva" }] }, novoId), 0);
});

test("3ª aula com o mesmo nome vira prospect, com as datas; não repete", () => {
  const d = base();
  for (const data of ["2026-12-01", "2026-12-03", "2026-12-08"]) registrarConvidados(d, { turmaId: "t1", data, convidados: [{ nome: "João Silva" }] }, novoId);
  const p = prospectsDeConvidados(d, "2026-12-08", novoId);
  assert.equal(p.length, 1);
  assert.equal(p[0].origem, "Convidado");
  assert.equal(p[0].etapa, "experimental");
  assert.equal(p[0].obs, "Treinou como convidado em 01/12, 03/12, 08/12");
  d.prospects.push(...p);
  assert.deepEqual(prospectsDeConvidados(d, "2026-12-08", novoId), []);
});

test("com 2 aulas ainda não vira prospect", () => {
  const d = base();
  for (const data of ["2026-12-01", "2026-12-03"]) registrarConvidados(d, { turmaId: "t1", data, convidados: [{ nome: "Ana" }] }, novoId);
  assert.deepEqual(prospectsDeConvidados(d, "2026-12-08", novoId), []);
});

test("convidado da experimental marca a aula feita e não gera prospect novo", () => {
  const d = base();
  registrarConvidados(d, { turmaId: "t3", data: "2026-12-05", convidados: [{ nome: "Patrícia Moura", prospectId: "r3" }] }, novoId);
  assert.equal(d.prospects[0].experimental.feita, "2026-12-05");
  assert.equal(d.convidados[0].prospectId, "r3");
  for (const data of ["2026-12-12", "2026-12-19"]) registrarConvidados(d, { turmaId: "t3", data, convidados: [{ nome: "Patrícia Moura" }] }, novoId);
  assert.deepEqual(prospectsDeConvidados(d, "2026-12-19", novoId), []);
});

test("nomes recentes: últimos 90 dias, um por pessoa, com a grafia mais recente", () => {
  const d = base();
  d.convidados = [{ nome: "joao silva", data: "2026-11-01" }, { nome: "João Silva", data: "2026-12-01" }, { nome: "Velho", data: "2026-08-01" }, { nome: "Ana", data: "2026-12-02" }];
  assert.deepEqual(nomesRecentes(d.convidados, "2026-12-08"), ["Ana", "João Silva"]);
});
