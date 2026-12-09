// Multiacademia (plano 2026-12-05, Task 10): migração da GB Sobradinho para academias/gb-sobradinho.
import { test } from "node:test";
import assert from "node:assert/strict";
import { migrarDocsPainel, contarItens, conferir, acessoComAcademia, tetoDeAlunos, separarValidos, carimbarParaCopia, carimbarDiario, faltantesNoPainel, presencaNoPainel } from "../js/logica/migracao.js";

const AGORA = "2026-12-05T15:00:00.000Z";
const LOGO = "data:image/png;base64,AAAA";
const antigos = () => ({
  meta: { versao: 9, geradoEm: "2026-01-01", semeadoEm: "x" },
  config: { valor: { academia: { nome: "GB Sobradinho" } } },
  alunos: { itens: { a1: { nome: "Ana", _o: 0 }, a2: { nome: "Bia", _o: 1 } } },
  mensalidades: { itens: {
    m1: { competencia: "2025-11", valor: 150, _o: 0 },
    m2: { competencia: "2026-01", valor: 150, _o: 1 },
    m3: { valor: 90, _o: 2 } } },
  "checkins-2026-01": { itens: { c1: { data: "2026-01-03" } } },
  "checkins-2026-02": { itens: { c2: { data: "2026-02-03" }, c3: { data: "2026-02-04" } } }
});

test("mensalidades viram um documento por ano da competência (sem competência: 0000)", () => {
  const n = migrarDocsPainel(antigos(), { agora: AGORA });
  assert.equal(n.mensalidades, undefined);
  assert.deepEqual(Object.keys(n["mensalidades-2025"].itens), ["m1"]);
  assert.deepEqual(Object.keys(n["mensalidades-2026"].itens), ["m2"]);
  assert.deepEqual(Object.keys(n["mensalidades-0000"].itens), ["m3"]);
  assert.deepEqual(n.alunos, antigos().alunos, "o resto é copiado igual");
  assert.deepEqual(n["checkins-2026-02"], antigos()["checkins-2026-02"]);
  assert.equal(n.meta.migradoEm, AGORA);
  assert.equal(n.meta.versao, 9);
});

test("contarItens antes e depois dá igual (check-ins e mensalidades somados)", () => {
  const antes = contarItens(antigos());
  assert.deepEqual(antes, { alunos: 2, mensalidades: 3, checkins: 3 });
  assert.deepEqual(contarItens(migrarDocsPainel(antigos(), { agora: AGORA })), antes);
});

test("migrar duas vezes não duplica nada (por id)", () => {
  const uma = migrarDocsPainel(antigos(), { agora: AGORA });
  const duas = migrarDocsPainel(uma, { agora: AGORA });
  assert.deepEqual(duas, uma);
  // Item repetido no balde antigo e no novo (rodou pela metade antes): fica um só.
  const meio = { ...antigos(), "mensalidades-2025": { itens: { m1: { competencia: "2025-11", valor: 150, _o: 0 } } } };
  assert.equal(contarItens(migrarDocsPainel(meio, { agora: AGORA })).mensalidades, 3);
});

test("conferir acusa a diferença quando falta um item", () => {
  const antes = contarItens(antigos());
  assert.deepEqual(conferir(antes, antes), { ok: true, diferencas: [] });
  const depois = { ...antes, checkins: 2 };
  assert.deepEqual(conferir(antes, depois), { ok: false, diferencas: ["checkins: 3 antes, 2 depois"] });
  assert.equal(conferir(antes, { alunos: 2, mensalidades: 3 }).ok, false, "coleção que sumiu");
});

test("a logo da GB entra só se a academia ainda não tem uma válida", () => {
  assert.equal(migrarDocsPainel(antigos(), { agora: AGORA, logoPadrao: LOGO }).config.valor.academia.logo, LOGO);
  const comLogo = antigos(); comLogo.config.valor.academia.logo = "data:image/png;base64,BBBB";
  assert.equal(migrarDocsPainel(comLogo, { agora: AGORA, logoPadrao: LOGO }).config.valor.academia.logo, "data:image/png;base64,BBBB");
  assert.equal(migrarDocsPainel(antigos(), { agora: AGORA }).config.valor.academia.logo, undefined);
});

test("acesso do aluno ganha o academiaId; teto de alunos do balde segue a regra", () => {
  assert.deepEqual(acessoComAcademia({ alunoId: "a1", nome: "Ana", ativo: true }, "gb-sobradinho"),
    { alunoId: "a1", nome: "Ana", ativo: true, academiaId: "gb-sobradinho" });
  assert.equal(tetoDeAlunos(150), 350);
});

test("rosto de aluno apagado e foto de turma que não existe ficam de fora (a regra recusaria o lote)", () => {
  const painel = { alunos: { itens: { a1: {} } }, professores: { itens: { p1: {} } }, turmas: { itens: { t1: {} } } };
  const rostos = { a1: { x: 1 }, p1: { x: 2 }, sumiu: { x: 3 } };
  assert.deepEqual(separarValidos("rostos", rostos, painel), { validos: { a1: { x: 1 }, p1: { x: 2 } }, ignorados: ["sumiu"] });
  const fotos = { "t1_2026-01-01": { turmaId: "t1" }, "t9_2026-01-01": { turmaId: "t9" } };
  assert.deepEqual(separarValidos("fotos", fotos, painel).ignorados, ["t9_2026-01-01"]);
  assert.deepEqual(separarValidos("portal", { a: {} }, painel), { validos: { a: {} }, ignorados: [] });
});

// Revisão final (C1/C2): a regra exige o carimbo da hora da gravação (request.time) em rosto, foto e diário.
test("rosto e foto copiados ganham o carimbo novo; o resto vai igual", () => {
  const AGORA_SRV = { servidor: true };
  assert.deepEqual(carimbarParaCopia("rostos", { a: 1, atualizadoEm: "velho" }, AGORA_SRV), { a: 1, atualizadoEm: AGORA_SRV });
  assert.deepEqual(carimbarParaCopia("fotos", { a: 1, atualizadoEm: "velho" }, AGORA_SRV), { a: 1, atualizadoEm: AGORA_SRV });
  assert.deepEqual(carimbarParaCopia("portal", { a: 1, atualizadoEm: "velho" }, AGORA_SRV), { a: 1, atualizadoEm: "velho" });
});

test("diário copiado: aula ganha atualizadoEm novo, peso ganha criadoEm novo", () => {
  const X = { servidor: true };
  assert.deepEqual(carimbarDiario("aulas", { turmaId: "t", atualizadoEm: "velho" }, X), { turmaId: "t", atualizadoEm: X });
  assert.deepEqual(carimbarDiario("pesos", { kg: 80, criadoEm: "velho" }, X), { kg: 80, criadoEm: X });
});

// Revisão final (C3): copiar de novo, com a academia já em uso, nunca sobrescreve o que está lá.
test("copiar de novo só acrescenta o que falta (não sobrescreve item, config nem meta)", () => {
  const novos = migrarDocsPainel(antigos(), { agora: AGORA });
  const existentes = {
    meta: { versao: 9, migradoEm: "antes" },
    config: { valor: { academia: { nome: "Mudado na academia" } } },
    alunos: { itens: { a1: { nome: "Ana Editada" }, a9: { nome: "Novo" } } }
  };
  const f = faltantesNoPainel(novos, existentes);
  assert.equal(f.meta, undefined);
  assert.equal(f.config, undefined);
  assert.deepEqual(f.alunos, { itens: { a2: { nome: "Bia", _o: 1 } } }, "a1 editado fica; só a2 entra");
  assert.deepEqual(Object.keys(f["mensalidades-2025"].itens), ["m1"], "documento que não existe entra inteiro");
  assert.deepEqual(faltantesNoPainel(novos, novos), {}, "tudo já copiado: nada a gravar");
});

test("conferência do painel: todo item antigo está na academia (itens novos não atrapalham)", () => {
  const novos = migrarDocsPainel(antigos(), { agora: AGORA });
  const emUso = JSON.parse(JSON.stringify(novos));
  emUso["checkins-2026-12"] = { itens: { c9: { data: "2026-12-05" } } };
  assert.deepEqual(presencaNoPainel(antigos(), emUso), { ok: true, diferencas: [] });
  delete emUso["checkins-2026-02"].itens.c3;
  assert.deepEqual(presencaNoPainel(antigos(), emUso), { ok: false, diferencas: ["checkins: falta 1 item antigo"] });
});
