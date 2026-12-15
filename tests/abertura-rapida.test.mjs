// Painel abre rápido: não espera os rostos (chegam depois) e a saída por inatividade mantém a cópia do aparelho.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const ler = c => readFile(new URL(`../${c}`, import.meta.url), "utf8");

test("ouvirPainel entrega os dados sem esperar os rostos e avisa quando os rostos chegam", async () => {
  const s = await ler("js/nuvem/painel.js");
  assert.match(s, /if \(docs\) cb\(\{ docs, rostos: rostos \|\| \[\], rostosProntos: rostos !== null \}\)/);
  const idx = await ler("js/telas/index.js");
  assert.match(idx, /store\.rostosProntos = false/);
  assert.match(idx, /if \(leitura\.rostosProntos && !store\.rostosProntos\) \{ store\.rostosProntos = true; rostosOk\(\); \}/);
  // A foto da turma no painel abre a análise na hora e espera os rostos lá dentro, com aviso e animação.
  const ck = await ler("js/telas/checkins.js");
  assert.doesNotMatch(ck, /await store\.rostosCarregados/);
  assert.equal((ck.match(/esperaRostos\(\)/g) || []).length, 4);
  const af = await ler("js/ui/analise-foto.js");
  assert.match(af, /esperar = null, refazer = null/);
  assert.match(af, /Carregando os rostos da academia…/);
  assert.match(af, /\.then\(\(\) => esperar\)/);
});

test("sair por inatividade mantém a cópia do aparelho; o botão Sair continua apagando", async () => {
  const fb = await ler("js/nuvem/firebase.js");
  assert.match(fb, /export async function sairMantendoCopia\(\) \{\n  await signOut\(auth\);\n  location\.replace\(location\.pathname\);\n\}/);
  const idx = await ler("js/telas/index.js");
  assert.match(idx, /sessionStorage\.setItem\(CHAVE_INATIVO, "1"\); \} catch \{ \/\* segue \*\/ \}\n    fb\.sairMantendoCopia\(\);/);
  assert.match(idx, /"Sair", "Cancelar"\)\) fb\.sairELimpar\(\);/);
});
