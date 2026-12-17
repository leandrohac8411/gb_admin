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
  assert.match(nuvem, /export const enviarAvaliacao = \(alunoId, turmaId, data, \{ tecnicas, nota, dificil, comentario \}\) =>/);
  assert.match(nuvem, /caminho\("avaliacoesAula"\), `\$\{alunoId\}_\$\{turmaId\}_\$\{data\}`/);
  assert.match(nuvem, /criadoEm: serverTimestamp\(\)/);
  assert.match(dados, /import \{ criarEnviador, notaDaAula \} from "\.\.\/logica\/feedback-aula\.js"/);
  assert.match(nuvem, /enviarAvaliacao/); // a avaliação vazia agora vai pelo enviador (excluirAula marca RETIRAR)
  const tela = readFileSync("js/aluno/telas/checkin.js", "utf8");
  assert.ok(tela.includes("Sua avaliação vai para o professor da aula, sem o seu nome. Em turma pequena, ele pode deduzir quem marcou."));
  for (const t of ["Como foi a aula para você?", "O que foi difícil?", "Comentário para o professor", "NOTAS.map(", "MOTIVOS_DIFICIL", "f.nota <= NOTA_DIFICIL", 'maxlength="280"'])
    assert.ok(tela.includes(t), t);
  assert.ok(!tela.includes("DIFICULDADES"), "os 3 rostos saíram");
});

test("o diário manda as avaliações pendentes (inclusive as de antes do feedback existir)", () => {
  const dados = readFileSync("js/aluno/dados.js", "utf8"), estado = readFileSync("js/aluno/estado.js", "utf8");
  assert.match(dados, /export const enviarAvaliacoesPendentes = aulas =>/);
  assert.match(dados, /criarEnviador\(\{/);
  assert.match(dados, /enviador\.marcarRetirar\(alunoId, id\);\n  await n\.apagarDiario\(alunoId, id\);/);
  assert.match(readFileSync("js/aluno/telas/checkin.js", "utf8"), /f\.dificil\.filter\(m => opcoesDificil\(\)\.includes\(m\)\)/);
  assert.match(estado, /enviarAvaliacoesPendentes\(l\)/);
  const salvar = dados.slice(dados.indexOf("export async function salvarAula"), dados.indexOf("export async function excluirAula"));
  assert.ok(!salvar.includes("enviarAvaliacao("), "salvar não manda direto: a escuta do diário manda (sem duplicar)");
});

test("diário do aluno usa a nota de 1 a 5 (as aulas antigas com rosto viram nota)", () => {
  const aula = readFileSync("js/aluno/telas/aula.js", "utf8"), diario = readFileSync("js/aluno/telas/diario.js", "utf8"), metas = readFileSync("js/aluno/logica/metas.js", "utf8");
  for (const [nome, s] of [["aula", aula], ["diario", diario], ["metas", metas]]) {
    assert.match(s, /notaDaAula\(/, nome);
    assert.ok(!/DIFICULDADES|nivelDificuldade|\.dificuldade >= 4/.test(s), `${nome} ainda usa os rostos`);
  }
  assert.match(diario, /filtro === "dificeis" \? notaDaAula\(a\) != null && notaDaAula\(a\) <= 2/);
  assert.match(aula, /Comentário para o professor/);
});
