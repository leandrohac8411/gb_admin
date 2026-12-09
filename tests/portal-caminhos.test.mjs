// Multiacademia (plano 2026-12-05, Task 8): o portal do aluno lê e grava dentro da academia do aluno.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = f => readFileSync(new URL(`../js/aluno/${f}`, import.meta.url), "utf8");

test("nuvem do portal: tudo dentro de academias/{id}, menos acessos/{email}", () => {
  const t = ler("nuvem.js");
  for (const c of ["portal", "portalGrade", "portalAulas", "fotos", "diarios", "checkinsAluno", "inscricoesAluno"]) {
    assert.doesNotMatch(t, new RegExp(`(doc|collection)\\(db, "${c}"`), `"${c}" direto na raiz`);
  }
  assert.match(t, /\.\.\.caminho\(/);
  assert.match(t, /doc\(db, "acessos", /);
});

test("portal define a academia do aluno antes de ler, e avisa se o acesso ainda não tem academia", () => {
  const t = ler("app.js");
  assert.match(t, /definirAcademiaAtual\(ctx\.acesso\.academiaId\)/);
  assert.match(t, /atualizando/);
});

test("diário antigo: só o migrar-diario.js lê a raiz, e leva para dentro da academia", () => {
  const t = ler("migrar-diario.js");
  // Lê aulas e pesos da raiz e grava dentro da academia (mesmo id).
  assert.match(t, /for \(const sub of \["aulas", "pesos"\]\)/);
  assert.match(t, /collection\(db, "diarios", alunoId, sub\)/);
  assert.match(t, /\.\.\.caminho\("diarios", alunoId, sub\), d\.id/);
  assert.match(t, /export async function migrarDiarioAntigo\(alunoId\)/);
});

test("login do aluno não fica preso: mostra Carregando, tem prazo e leva o diário antigo em segundo plano", () => {
  const t = readFileSync("js/aluno/app.js", "utf8");
  assert.ok(!/await \(await import\("\.\/migrar-diario\.js"\)\)/.test(t), "a migração do diário não pode segurar a entrada");
  assert.match(t, /import\("\.\/migrar-diario\.js"\)\.then\(m => m\.migrarDiarioAntigo\(/);
  assert.match(t, /ctx\.situacao = "carregando"; desenhar\(\);/);
  assert.match(t, /comPrazo\(nuvem\.lerAcesso\(/);
  assert.match(readFileSync("js/aluno/entrar.js", "utf8"), /semResposta/);
});

test("aluno manda a avaliação da aula para o professor, sem travar o diário", () => {
  const dados = readFileSync("js/aluno/dados.js", "utf8"), nuvem = readFileSync("js/aluno/nuvem.js", "utf8");
  assert.match(nuvem, /export const enviarAvaliacao = \(alunoId, turmaId, data, \{ tecnicas, dificuldade \}\) =>/);
  assert.match(nuvem, /caminho\("avaliacoesAula"\), `\$\{alunoId\}_\$\{turmaId\}_\$\{data\}`/);
  assert.match(nuvem, /criadoEm: serverTimestamp\(\)/);
  assert.match(dados, /import \{ avaliacaoDaAula \} from "\.\.\/logica\/feedback-aula\.js"/);
  const salvar = dados.slice(dados.indexOf("export async function salvarAula"), dados.indexOf("export const excluirAula"));
  assert.ok(salvar.indexOf("n.salvarDiario(") < salvar.indexOf("n.enviarAvaliacao("), "a avaliação vai depois do diário");
  assert.match(salvar, /n\.enviarAvaliacao\(aluno\.alunoId, aula\.turmaId, aula\.data, avaliacaoDaAula\(aula\)\)\.catch\(/);
  assert.match(dados, /export async function excluirAula[\s\S]*?n\.enviarAvaliacao\([\s\S]*?\{ tecnicas: \{\}, dificuldade: null \}\)\.catch\(/);
  assert.ok(readFileSync("js/aluno/telas/checkin.js", "utf8").includes("Sua avaliação vai para o professor da aula, sem o seu nome. Em turma pequena, ele pode deduzir quem marcou."));
});
