// Auditoria: resumo por pessoa, pendências do professor (as mesmas que ele vê) e situação do aluno.
import { test } from "node:test";
import assert from "node:assert/strict";
import { gerarDados } from "../js/dados-ficticios.js";
import { resumoPorPessoa, pendenciasDoProfessor, situacaoDoAluno } from "../js/logica/auditoria-resumo.js";

const dia = 864e5, agora = Date.parse("2026-12-16T15:00:00-03:00");

test("resumo por pessoa: mais parado primeiro, com entradas e ações dos 30 dias", () => {
  const ev = [
    { uid: "f", nome: "Fernando", app: "professor", tipo: "entrou", em: agora - 5 * dia, pessoaId: "p1" },
    { uid: "f", nome: "Fernando", app: "professor", tipo: "acao", acao: "chamada", em: agora - 5 * dia, pessoaId: "p1" },
    { uid: "s", nome: "Stephany", app: "painel", tipo: "entrou", em: agora - dia },
    { uid: "s", nome: "Stephany", app: "painel", tipo: "editou", em: agora - dia, itens: [{}] }
  ];
  const r = resumoPorPessoa(ev, agora);
  assert.deepEqual(r.map(x => x.nome), ["Fernando", "Stephany"]);
  assert.equal(r[0].entradas30, 1);
  assert.equal(r[0].acoes30, 1);
  assert.equal(r[0].ultimo, agora - 5 * dia);
  assert.equal(r[0].pessoaId, "p1");
});

test("pendências do professor: aula dele de ontem sem presença conta, como no portal dele", () => {
  const d = gerarDados("2026-12-16");
  const p = d.professores[0];
  const ontem = "2026-12-15";
  const turma = d.turmas.find(t => t.professorId === p.id && Number(t.diaSemana) === 2) || d.turmas.find(t => t.professorId === p.id);
  turma.diaSemana = 2; // terça (15/12/2026)
  d.checkins = d.checkins.filter(c => !(c.turmaId === turma.id && c.data === ontem));
  const r = pendenciasDoProfessor(d, p, "2026-12-16", [], []);
  assert.ok(r.presenca >= 1);
  assert.equal(typeof r.avaliar, "number");
  assert.ok(r.aulas30 >= 1);
  assert.equal(r.fotos30, 0);
});

test("situação do aluno", () => {
  const ev = [{ app: "aluno", tipo: "entrou", pessoaId: "a1", em: agora }];
  assert.equal(situacaoDoAluno({ id: "a1" }, true, ev).tipo, "entrou");
  const sem = situacaoDoAluno({ id: "a2" }, true, ev, Date.parse("2026-12-17T10:00:00-03:00"));
  assert.equal(sem.tipo, "sem-entrada");
  assert.match(sem.texto, /sem entrada desde 17\/12/);
  assert.equal(situacaoDoAluno({ id: "a3" }, false, ev).tipo, "sem-conta");
});
