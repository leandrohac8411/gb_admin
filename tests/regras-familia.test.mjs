// Regras da família no portal: um login vale para os perfis da lista dele (plano 2026-12-11, tarefa 9).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

for (const arq of ["firestore.rules", "firestore.rules.fase2"]) {
  const r = readFileSync(arq, "utf8");
  const academias = r.slice(r.indexOf("match /academias/{a} {"), r.indexOf("match /{caminho=**}"));

  test(`${arq}: dentro da academia, o aluno vale pelos perfis do login`, () => {
    assert.doesNotMatch(academias, /== meuAlunoId\(\)/);
    for (const m of ["portal/{alunoId}", "diarios/{alunoId}", "checkinsAluno/{id}", "inscricoesAluno/{id}", "pagamentosAluno/{id}"]) {
      const i = academias.indexOf(`match /academias/{a}/${m}`);
      assert.ok(i >= 0, m);
      assert.match(academias.slice(i, academias.indexOf("\n    }", i)), /meuPerfil\(/, m);
    }
  });

  test(`${arq}: funções da família`, () => {
    assert.match(r, /function acessoMeu\(\) \{ return get\(\/databases\/\$\(database\)\/documents\/acessos\/\$\(request\.auth\.token\.email\)\)\.data; \}/);
    assert.match(r, /function meuPerfil\(id\) \{ return id == meuAlunoId\(\) \|\| id in acessoMeu\(\)\.get\('perfis', \{\}\); \}/);
    assert.match(r, /function perfilKids\(id\) \{ return meuPerfil\(id\) && id in acessoMeu\(\)\.get\('kids', \[\]\); \}/);
    assert.match(r, /function temPerfilKids\(\) \{ return acessoMeu\(\)\.get\('kids', \[\]\)\.size\(\) > 0; \}/);
  });

  test(`${arq}: o acesso aceita a lista de perfis, com no máximo 8`, () => {
    const i = r.indexOf("match /acessos/{email}"), b = r.slice(i, r.indexOf("\n    }", i));
    assert.match(b, /hasOnly\(\['alunoId', 'nome', 'ativo', 'academiaId', 'perfis', 'kids'\]\)/);
    assert.match(b, /request\.resource\.data\.get\('perfis', \{\}\)\.size\(\) <= 8 && request\.resource\.data\.get\('kids', \[\]\)\.size\(\) <= 8/);
  });
}
