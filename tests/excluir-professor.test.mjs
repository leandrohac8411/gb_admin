import { test } from "node:test";
import assert from "node:assert/strict";
import { excluirProfessor } from "../js/logica/escala.js";

const dados = () => ({
  professores: [{ id: "f", nome: "Fernando" }, { id: "fc", nome: "Fernando Correa" }, { id: "l", nome: "Lucas" }],
  turmas: [{ id: "t1", professorId: "f" }, { id: "t2", professorId: "f" }, { id: "t3", professorId: "l" }],
  aulasDadas: [
    { id: "t3_2026-12-10", turmaId: "t3", data: "2026-12-10", professorId: "f" },
    { id: "t1_2026-12-11", turmaId: "t1", data: "2026-12-11", professorId: "fc" },
    { id: "t1_2026-12-12", turmaId: "t1", data: "2026-12-12", professorId: "l", contar: true }]
});

test("excluir professor: as turmas e substituições dele passam para o outro", () => {
  const d = dados();
  excluirProfessor(d, "f", "fc");
  assert.deepEqual(d.professores.map(p => p.id), ["fc", "l"]);
  assert.deepEqual(d.turmas.map(t => t.professorId), ["fc", "fc", "l"]);
  // Substituição por ele vira do novo; a que já era do novo vira normal (sai); as outras ficam.
  assert.deepEqual(d.aulasDadas.map(x => [x.id, x.professorId]), [["t3_2026-12-10", "fc"], ["t1_2026-12-12", "l"]]);
});

test("excluir professor sem turmas não precisa de outro", () => {
  const d = dados();
  excluirProfessor(d, "fc");
  assert.equal(d.professores.length, 2);
  // A substituição que ele faria volta para o professor da turma.
  assert.ok(!d.aulasDadas.some(x => x.id === "t1_2026-12-11"));
});

test("excluir professor com turmas e sem para quem passar dá erro", () => {
  assert.throws(() => excluirProfessor(dados(), "f"), /turmas/);
});
