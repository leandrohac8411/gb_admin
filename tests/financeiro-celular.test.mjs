// Financeiro no celular: card da mensalidade arrumado, filtro sem cortar palavra e valores inteiros nos cartões.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const fin = readFileSync("js/telas/financeiro.js", "utf8"), css = readFileSync("css/admin.css", "utf8");

test("card da mensalidade: cada pedaço tem o seu lugar no celular", () => {
  assert.match(fin, /<table class="tabela resp mens">/);
  for (const c of ["m-pessoa", "m-mes", "m-vence", "m-valor", "m-status", "m-acao"]) assert.match(fin, new RegExp(`class="${c}[" $]`));
  assert.match(css, /\.tabela\.resp\.mens tr\{grid-template-columns:minmax\(0,1fr\) auto;grid-template-areas:"pessoa pessoa" "mes valor" "vence status" "acao acao"/);
  assert.match(css, /\.tabela\.resp\.mens \.m-acao \.btn\{width:100%/);
});

test("filtro 'Em atraso (todos os meses)' tem versão curta no celular", () => {
  assert.match(fin, /<span class="longo">Em atraso \(todos os meses\)<\/span><span class="curto">Todos os atrasos<\/span>/);
});

test("cartões do resumo: o valor diminui para caber, nunca é cortado com reticências", () => {
  assert.doesNotMatch(css, /\.kpi b\{[^}]*text-overflow:ellipsis/);
  assert.match(css, /\.kpi\{container-type:inline-size\}/);
  assert.match(css, /\.kpi b\.longo\{font-size:clamp\(14px,13cqi,36px\)/);
});

test("só valor longo (mais de 6 caracteres, ex.: R$ 0,00) encolhe; número curto fica do tamanho de sempre", () => {
  for (const f of ["js/telas/operacao.js", "js/telas/evento.js"])
    assert.match(readFileSync(f, "utf8"), /<b\$\{String\(valor\)\.length > 6 \? ' class="longo"' : ""\}>\$\{valor\}<\/b>/, f);
  assert.match(fin, /<b\$\{String\(valor\)\.length > 6 \? ' class="longo"' : ""\}>/);
  assert.match(readFileSync("js/telas/bjjcore.js", "utf8"), /<b class="longo">\$\{reais\(/);
});

test("botão 'Marcar pago' no verde do selo Pago", () => {
  assert.match(fin, /<button class="btn sec peq pagar" data-pagar=/);
  assert.match(css, /\.btn\.pagar\{background:var\(--good-soft\);color:var\(--good\);border-color:#bfe6cd\}/);
  assert.match(css, /\.btn\.pagar:hover\{background:var\(--good\);color:#fff;border-color:var\(--good\)\}/);
});

test("cartões do Financeiro no celular: dois a dois, compactos, com R$ menor", () => {
  assert.equal((fin.match(/<div class="kpis lista-m">/g) || []).length, 4);
  assert.doesNotMatch(fin, /<div class="kpis">/);
  assert.match(fin, /String\(valor\)\.replace\(\/\^R\\\$\\s\?\/, '<span class="moeda">R\$<\/span>'\)/);
  assert.match(css, /\.kpis\.lista-m\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\);gap:10px\}/);
  assert.match(css, /\.kpis\.lista-m \.kpi\{min-height:0;padding:14px 14px 15px\}/);
  assert.match(css, /\.kpis\.lista-m \.kpi b\{font-size:clamp\(14px,16cqi,30px\)/);
  assert.doesNotMatch(css, /grid-template-areas:"rot val"/);
});
