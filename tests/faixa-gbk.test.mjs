// Sistema de faixas GBK (kids): branca e cinza-branca têm 5 graus (4 brancos + 1 vermelho), mínimo 6 meses;
// as demais têm 11 graus (4 brancos, 4 vermelhos e 3 da cor seguinte), mínimo 1 ano. Grau mensal.
import { test } from "node:test";
import assert from "node:assert/strict";
import { grausMax, coresDosGraus, faixaSVG, CORES_FAIXA } from "../js/ui/faixa.js";
import { aptidao, graduarAluno, REGRAS_KIDS } from "../js/logica/graduacao.js";
import { montarEstadoDiario } from "../js/logica/portal-diario.js";
import * as portalFaixa from "../js/aluno/ui/faixa.js";
import { somarDias } from "../js/logica/datas.js";

const H = "2026-12-12";
const aulas = (alunoId, n, aPartir) => Array.from({ length: n }, (_, i) => ({ alunoId, data: somarDias(aPartir, i) }));
const kid = extra => ({ id: "k", categoria: "kids", status: "ativo", nascimento: "2015-01-01", ...extra });

test("graus máximos: adulto 4, kids branca e cinza-branca 5, demais kids 11", () => {
  assert.equal(grausMax("branca", false), 4);
  assert.equal(grausMax("azul"), 4);
  assert.equal(grausMax("branca", true), 5);
  assert.equal(grausMax("cinza-branca"), 5);
  assert.equal(grausMax("cinza"), 11);
  assert.equal(grausMax("amarela-preta"), 11);
  assert.equal(grausMax("verde"), 11);
});

test("cores dos graus seguem a tabela GBK", () => {
  const B = "#ffffff", V = "#d32027";
  assert.deepEqual(coresDosGraus("branca", true), [B, B, B, B, V]);
  assert.deepEqual(coresDosGraus("cinza"), [B, B, B, B, V, V, V, V, CORES_FAIXA.amarela, CORES_FAIXA.amarela, CORES_FAIXA.amarela]);
  assert.deepEqual(coresDosGraus("amarela").slice(8), Array(3).fill(CORES_FAIXA.laranja));
  assert.deepEqual(coresDosGraus("laranja-preta").slice(8), Array(3).fill(CORES_FAIXA.verde));
  assert.deepEqual(coresDosGraus("verde-branca").slice(8), Array(3).fill(CORES_FAIXA.azul));
  assert.deepEqual(coresDosGraus("roxa"), [B, B, B, B]);
});

test("faixa kids desenha os graus no corpo, sem ponta preta", () => {
  const s = faixaSVG("cinza", 6);
  assert.match(s, /aria-label="Faixa cinza, 6 graus"/);
  assert.equal((s.match(/class="grau"/g) || []).length, 6);
  assert.doesNotMatch(s, /x="206"/);
  assert.match(faixaSVG("cinza", 40), /11 graus/);
  assert.match(faixaSVG("branca", 5, { kids: true }), /5 graus/);
  assert.match(faixaSVG("branca", 5), /4 graus/);   // branca sem dizer kids = adulto
});

test("kids cinza com 4 graus vai para o 5º grau, não para a faixa", () => {
  const k = kid({ faixa: "cinza", graus: 4, ultimaGraduacao: "2026-10-01", desdeFaixa: "2025-06-01" });
  assert.equal(aptidao(k, aulas("k", 8, "2026-10-02"), H).tipo, "grau");
  const r = graduarAluno({ graduacoes: [] }, k, { tipo: "grau" }, H);
  assert.equal(k.graus, 5);
  assert.equal(r.graus, 5);
});

test("kids troca de faixa com 11 graus e 1 ano na faixa", () => {
  const base = { faixa: "cinza", graus: 11, ultimaGraduacao: "2026-10-01" };
  assert.equal(aptidao(kid({ ...base, desdeFaixa: "2025-12-01" }), aulas("k", 8, "2026-10-02"), H).proximaFaixa, "cinza-preta");
  assert.equal(aptidao(kid({ ...base, desdeFaixa: "2026-03-01" }), aulas("k", 8, "2026-10-02"), H).tipo, null);
  assert.equal(REGRAS_KIDS.mesesMinFaixaLonga, 12);
  const k = kid({ faixa: "cinza", graus: 11 });
  assert.equal(graduarAluno({ graduacoes: [] }, k, { tipo: "grau" }, H), null);
});

test("kids branca troca com 5 graus e 6 meses", () => {
  const k = kid({ faixa: "branca", graus: 5, ultimaGraduacao: "2026-10-01", desdeFaixa: "2026-06-01" });
  assert.equal(aptidao(k, aulas("k", 8, "2026-10-02"), H).proximaFaixa, "cinza-branca");
});

test("portal da criança mostra cinza e até 11 graus", () => {
  const e = montarEstadoDiario({ portal: { faixa: "cinza", graus: 6, ultimaGraduacao: "2026-12-12" }, kids: true });
  assert.equal(e.perfil.faixa.cor, "cinza");
  assert.equal(e.perfil.graus.length, 6);
  assert.equal(e.perfil.grausMax, 11);
  assert.equal(e.perfil.kids, true);
  const adulto = montarEstadoDiario({ portal: { faixa: "azul", graus: 9 } });
  assert.equal(adulto.perfil.graus.length, 4);
  assert.equal(adulto.perfil.grausMax, 4);
});

test("desenho do portal conhece as faixas kids", () => {
  assert.equal(portalFaixa.corDaFaixa("cinza"), "cinza");
  assert.equal(portalFaixa.corDaFaixa("xyz"), "branca");
  assert.equal(portalFaixa.NOMES["cinza-preta"], "cinza e preta");
  assert.equal(portalFaixa.proximaFaixa("cinza", true), "cinza-preta");
  assert.equal(portalFaixa.proximaFaixa("azul"), "roxa");
  assert.match(portalFaixa.faixaSVG(6, { cor: "cinza", kids: true }), /aria-label="Faixa cinza, 6 graus"/);
});

test("telas do portal não fixam 4 graus", async () => {
  const { readFile } = await import("node:fs/promises");
  for (const f of ["inicio", "perfil", "evolucao"]) {
    const s = await readFile(new URL(`../js/aluno/telas/${f}.js`, import.meta.url), "utf8");
    assert.doesNotMatch(s, /de 4 graus|n < 4/, f);
  }
});

test("faixinha da barra do portal: listra no meio e, na criança, sem ponta preta", () => {
  const cp = portalFaixa.miniFaixa("cinza-preta", true);
  assert.match(cp, /class="mb kids"/);
  assert.match(cp, /linear-gradient\(#8e8e93 0 35%, #111111 35% 65%, #8e8e93 65%\)/);
  assert.match(portalFaixa.miniFaixa("cinza-branca", true), /#ffffff 35% 65%/);
  assert.match(portalFaixa.miniFaixa("cinza", true), /background:#8e8e93"/);
  assert.match(portalFaixa.miniFaixa("azul", false), /class="mb"/);
  assert.match(portalFaixa.miniFaixa("<x>"), /background:#f4f2ee/);
});

test("barra Aulas na faixa usa a faixinha", async () => {
  const { readFile } = await import("node:fs/promises");
  const s = await readFile(new URL("../js/aluno/telas/inicio.js", import.meta.url), "utf8");
  assert.match(s, /miniFaixa\(cor, kids\)/);
  assert.match(s, /miniFaixa\(prox \|\| cor, kids\)/);
});
