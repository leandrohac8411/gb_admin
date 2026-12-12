// Aula livre nas telas: opção no cadastro da turma, etiqueta onde a presença aparece e fora das contagens.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ler = p => readFileSync(p, "utf8");

test("cadastro da turma: caixa 'Aula livre' grava turma.livre", () => {
  const s = ler("js/telas/agenda.js");
  assert.ok(s.includes('<label class="check cheio"><input type="checkbox" id="t-livre"${t.livre ? " checked" : ""}> Aula livre (ex.: sábado): o professor posta a foto e marca quem estava, mas a presença não conta</label>'));
  assert.ok(s.includes('livre: el.querySelector("#t-livre").checked || undefined'));
});

test("telas de contagem usam só as presenças que contam (aula livre fora)", () => {
  const proibidos = [/aptidao\([^)]*d\.checkins/, /aulas30\([^)]*d\.checkins/, /ultimoTreino\([^)]*d\.checkins/, /gruposGraduacao\([^)]*d\.checkins/];
  for (const f of ["aluno", "alunos", "evento", "gestao", "graduacoes", "operacao", "dashboard"]) {
    const s = ler(`js/telas/${f}.js`);
    for (const r of proibidos) assert.ok(!r.test(s), `${f}: ${r}`);
  }
});

test("etiqueta 'Aula livre' onde a presença aparece (painel, portal do professor e do aluno)", () => {
  const ck = ler("js/telas/checkins.js");
  assert.ok(ck.includes('${ehAulaLivre(t) ? `<small class="tag-livre">Aula livre</small>` : ""}'));
  assert.ok(ck.includes('${ehAulaLivre(turma) ? `<p class="aviso-livre">${ROTULO_AULA_LIVRE}: a foto e a chamada ficam registradas, mas não contam para graduação, frequência e metas.</p>` : ""}'));
  assert.ok(ler("js/telas/agenda.js").includes('${ehAulaLivre(t) ? `<small class="tag-livre">Aula livre</small>` : ""}'));
  assert.ok(ler("js/telas/aluno.js").includes('${ehAulaLivre(t) ? " · Aula livre" : ""}'));
  assert.ok(ler("js/professor/telas/aula.js").includes('${aula.turma?.livre ? `<p class="pp-assunto"><b>Aula livre:</b> tire a foto e marque quem estava; fica registrado, mas não conta como presença.</p>` : ""}'));
  assert.ok(ler("js/aluno/telas/diario.js").includes('a.livre ? "Aula livre" : ""'));
  const css = ler("css/admin.css");
  assert.ok(css.includes(".tag-livre{"));
  assert.ok(css.includes(".aviso-livre{"));
});
