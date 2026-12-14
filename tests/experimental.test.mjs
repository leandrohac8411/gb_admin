import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DIAS_EXPERIMENTAL, periodoExperimental, experimentaisAptos, experimentaisDaEquipe } from "../js/logica/experimental.js";

const turmas = [{ id: "ad", categoria: "adulto" }, { id: "kd", categoria: "kids" }];
const ana = { id: "r1", nome: "Ana Exemplo", etapa: "experimental", experimental: { data: "2026-12-01", turmaId: "ad" } };
const beto = { id: "r2", nome: "Beto Exemplo", etapa: "experimental", experimental: { data: "2026-12-20", turmaId: "kd" } };
const caio = { id: "r3", nome: "Caio Exemplo", etapa: "contato" };
const conv = [{ nome: "Ana Exemplo", prospectId: "r1", data: "2026-12-02", turmaId: "ad" }, { nome: "Ana Exemplo", prospectId: "r1", data: "2026-12-05", turmaId: "ad" }];

test("14 dias corridos contados da primeira aula feita", () => {
  assert.equal(DIAS_EXPERIMENTAL, 14);
  assert.deepEqual(periodoExperimental(ana, conv, "2026-12-06"), { inicio: "2026-12-02", fim: "2026-12-15", aulas: 2, dia: 5, encerrado: false });
  assert.equal(periodoExperimental(ana, conv, "2026-12-15").encerrado, false);
  assert.equal(periodoExperimental(ana, conv, "2026-12-16").encerrado, true);
});

test("sem aula feita ainda: o período não começou", () => {
  assert.deepEqual(periodoExperimental(beto, [], "2026-12-10"), { inicio: "", fim: "", aulas: 0, dia: 0, encerrado: false });
});

test("aptos: experimental da categoria da turma, dentro dos 14 dias", () => {
  const ps = [ana, beto, caio];
  assert.deepEqual(experimentaisAptos(ps, conv, turmas, { id: "ad", categoria: "adulto" }, "2026-12-10"), [{ id: "r1", nome: "Ana Exemplo" }]);
  assert.deepEqual(experimentaisAptos(ps, conv, turmas, { id: "ad", categoria: "adulto" }, "2026-12-16"), []); // período encerrado
  assert.deepEqual(experimentaisAptos(ps, conv, turmas, { id: "kd", categoria: "kids" }, "2026-12-10"), [{ id: "r2", nome: "Beto Exemplo" }]); // ainda não começou
  assert.deepEqual(experimentaisAptos(ps, conv, turmas, { id: "ad", categoria: "adulto" }, "2026-12-01"), []); // antes do começo
});

test("espelho da equipe leva só nome, categoria e o período (sem telefone)", () => {
  const d = { prospects: [ana, { ...beto, telefone: "61999990000" }, caio], convidados: conv, turmas };
  assert.deepEqual(experimentaisDaEquipe(d, "2026-12-10"), [
    { id: "r1", nome: "Ana Exemplo", categoria: "adulto", inicio: "2026-12-02", fim: "2026-12-15" },
    { id: "r2", nome: "Beto Exemplo", categoria: "kids", inicio: "", fim: "" }]);
  assert.deepEqual(experimentaisDaEquipe(d, "2026-12-16").map(x => x.id), ["r2"]);
});

test("foto: Experimental abre um segundo select só com os aptos", async () => {
  const s = await readFile(new URL("../js/ui/analise-foto.js", import.meta.url), "utf8");
  for (const t of ['value="exp"', "data-exp=", "Quem é o experimental"]) assert.ok(s.includes(t), t);
});

test("painel: o card do experimental mostra as aulas e o dia do período, ou que encerrou", async () => {
  const s = await readFile(new URL("../js/telas/operacao.js", import.meta.url), "utf8");
  for (const t of ["periodoExperimental(", "Período encerrado", "de ${DIAS_EXPERIMENTAL}"]) assert.ok(s.includes(t), t);
});
