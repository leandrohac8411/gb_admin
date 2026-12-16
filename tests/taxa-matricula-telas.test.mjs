// Taxa de matrícula nas telas: caixa no cadastro do aluno novo, padrão em Configurações, rótulo e reajuste.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ler = p => readFileSync(p, "utf8");

test("cadastro do aluno novo: caixa 'Cobrar taxa de matrícula' que mostra o valor (padrão de Configurações)", () => {
  const s = ler("js/telas/alunos.js");
  assert.ok(s.includes('<label class="check cheio"><input type="checkbox" id="f-taxa" name="cobrarTaxa"> Cobrar taxa de matrícula</label>'));
  assert.ok(s.includes('<div class="field" id="f-taxa-campo" hidden><label for="f-taxa-valor">Valor da taxa (R$)</label>'));
  assert.ok(s.includes('value="${store.dados.config.taxaMatricula ? esc(String(store.dados.config.taxaMatricula).replace(".", ",")) : ""}"'));
  assert.ok(s.includes('el.querySelector("#f-taxa-campo").hidden = !el.querySelector("#f-taxa").checked'));
  assert.ok(s.includes('f.cobrarTaxa && !valorDaTaxa(f.taxaValor) ? "Informe o valor da taxa de matrícula (ex.: 150,00)."'));
  assert.ok(s.includes('if (f.cobrarTaxa) d.mensalidades.push(taxaDeMatricula({ id: store.novoId("m"), alunoId: alvo.id, hojeISO: hoje, valor: valorDaTaxa(f.taxaValor) }));'));
});

test("Configurações: taxa de matrícula padrão (vazio = sem valor sugerido)", () => {
  const s = ler("js/telas/admin.js");
  assert.ok(s.includes('<div class="field"><label for="cf-taxa">Taxa de matrícula padrão (R$)</label><input class="input" id="cf-taxa" inputmode="decimal"'));
  assert.ok(s.includes('if (v("#cf-taxa") && !valorDaTaxa(v("#cf-taxa"))) return erroEm(el, "#cf-erro", "Confira a taxa de matrícula padrão (ex.: 150,00).");'));
  assert.ok(s.includes('c.taxaMatricula = valorDaTaxa(v("#cf-taxa"));'));
});

test("kids vira adulto: o reajuste de valor não mexe na taxa de matrícula", () => {
  assert.ok(ler("js/telas/graduacoes.js").includes("soMensalidades(d.mensalidades).filter(m => m.alunoId === a.id && !m.pagoEm && m.competencia >= hoje.slice(0, 7)).forEach(m => { m.valor = a.valor; });"));
});

test("rótulo 'Taxa de matrícula' no Financeiro, na ficha e nos Pagamentos do portal (Pix com identificação própria)", () => {
  const fin = ler("js/telas/financeiro.js");
  assert.ok(fin.includes('const sub = ehTaxaMatricula(m) ? ROTULO_TAXA : a?.categoria === "kids"'));
  assert.ok(fin.includes('${ehTaxaMatricula(m) ? ROTULO_TAXA : competenciaTexto(m.competencia)} · <b>${reais(m.valor)}</b>'));
  assert.ok(ler("js/telas/aluno.js").includes('<b>${ehTaxaMatricula(m) ? ROTULO_TAXA : competenciaTexto(m.competencia)}</b>'));
  const pg = ler("js/aluno/telas/pagamentos.js");
  assert.ok(pg.includes('const mesDe = (comp, m) => (m?.tipo === "matricula" ? "Taxa de matrícula" : mesAno(`${comp}-01`));'));
  assert.ok(readFileSync("js/logica/portal-financeiro.js", "utf8").includes('txid: `${m.tipo === "matricula" ? "MAT" : ""}${m.competencia}${nome}`') && pg.includes("pixDaMensalidade(pix, m, nome)"));
  assert.ok(!/mesDe\(m\.competencia\)(?!,)/.test(pg));
});

test("recibo do portal: a taxa sai como 'referente à taxa de matrícula'", () => {
  const pg = ler("js/aluno/telas/pagamentos.js");
  assert.ok(pg.includes('${m.tipo === "matricula" ? "referente à <b>taxa de matrícula</b>" : `referente à mensalidade de'));
});
