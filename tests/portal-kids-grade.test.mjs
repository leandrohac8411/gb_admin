// Turmas kids no portal: só para quem tem perfil de criança no login (plano 2026-12-11, tarefa 10).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { espelhoGrade } from "../js/logica/portal.js";
import { montarEstadoDiario } from "../js/logica/portal-diario.js";

const d = { turmas: [
  { id: "t1", diaSemana: 1, horario: "19:00", programa: "GB1", categoria: "adulto" },
  { id: "t2", diaSemana: 1, horario: "17:00", programa: "Kids", categoria: "kids" }
], professores: [], config: {} };

test("grade: adultas em turmas, kids em turmasKids", () => {
  const g = espelhoGrade(d, "2026-12-11");
  assert.deepEqual(Object.keys(g.turmas), ["t1"]);
  assert.deepEqual(Object.keys(g.turmasKids), ["t2"]);
});

test("cada perfil vê só as turmas da categoria dele", () => {
  const g = espelhoGrade(d, "2026-12-11"), base = { portal: {}, diario: [], pendentes: [], prefs: {} };
  assert.deepEqual(montarEstadoDiario({ ...base, grade: g, kids: true }).grade.map(t => t.id), ["t2"]);
  assert.deepEqual(montarEstadoDiario({ ...base, grade: g, kids: false }).grade.map(t => t.id), ["t1"]);
  assert.deepEqual(montarEstadoDiario({ ...base, grade: { turmas: g.turmas }, kids: true }).grade, [], "grade antiga sem turmasKids");
});

for (const arq of ["firestore.rules", "firestore.rules.fase2"]) {
  test(`${arq}: turma kids só com perfil de criança`, () => {
    const r = readFileSync(arq, "utf8");
    const bloco = m => { const i = r.indexOf(`match /academias/{a}/${m}`); return r.slice(i, r.indexOf("\n    }", i)); };
    const KIDS = "get(/databases/$(database)/documents/academias/$(a)/portalGrade/atual).data.get('turmasKids', {})";
    assert.ok(bloco("checkinsAluno/{id}").includes(`(perfilKids(request.resource.data.alunoId) && request.resource.data.turmaId in ${KIDS})`));
    assert.ok(bloco("diarios/{alunoId}/aulas/{aulaId}").includes(`(perfilKids(alunoId) && request.resource.data.turmaId in ${KIDS})`));
    assert.ok(bloco("fotos/{fotoId}").includes(`(temPerfilKids() && resource.data.turmaId in ${KIDS})`));
  });
}
