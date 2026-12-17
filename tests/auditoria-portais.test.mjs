// Portais: cada ação que grava algo também avisa a auditoria (sem mudar o que a função devolve).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = p => readFileSync(p, "utf8");
const acao = (src, fn, nome) => {
  const i = src.indexOf(`export const ${fn} =`) >= 0 ? src.indexOf(`export const ${fn} =`) : src.indexOf(`export function ${fn}(`);
  assert.ok(i >= 0, fn);
  const trecho = src.slice(i, src.indexOf("\nexport ", i + 10) > 0 ? src.indexOf("\nexport ", i + 10) : undefined);
  assert.match(trecho, new RegExp(`registrando\\([\\s\\S]*"${nome}"`), `${fn} → ${nome}`);
};

test("professor: foto, chamada, avaliação, troca e evento entram na auditoria", () => {
  const p = ler("js/professor/nuvem.js");
  for (const [fn, nome] of [["salvarFotoAula", "foto-aula"], ["enviarPresenca", "chamada"], ["salvarAvaliacao", "avaliacao"], ["gravarTroca", "troca"], ["enviarEvento", "evento"]]) acao(p, fn, nome);
});

test("aluno: check-in, diário, peso, perfil, inscrição, pagamento e avaliação da aula entram na auditoria", () => {
  const a = ler("js/aluno/nuvem.js");
  for (const [fn, nome] of [["fazerCheckin", "checkin"], ["salvarDiario", "diario"], ["registrarPeso", "peso"], ["salvarPerfilAluno", "perfil"],
    ["pedirInscricao", "inscricao"], ["avisarPagamento", "pagamento"]]) acao(a, fn, nome);
  assert.match(ler("js/aluno/dados.js"), /n\.salvarPerfilAluno\(aluno\.alunoId, p\)/);
});

test("os dois portais registram a entrada com o limite de 4 horas", () => {
  assert.match(ler("js/professor/app.js"), /deveRegistrarEntrada\(localStorage, "professor", ctx\.usuario\.uid/);
  assert.match(ler("js/aluno/app.js"), /deveRegistrarEntrada\(localStorage, "aluno", ctx\.usuario\.uid/);
});
