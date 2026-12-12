// Regra: 3 semanas (21 dias) de atraso numa mensalidade tiram o acesso ao portal; o admin vê o porquê no sino
// e na ficha. Volta sozinho quando a mensalidade é paga (ou quando o aluno avisa que pagou, até a conferência).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DIAS_BLOQUEIO, atrasoQueBloqueia, bloqueadosPorAtraso } from "../js/logica/portal-financeiro.js";
import { acessosPorEmail } from "../js/logica/portal.js";

const hoje = "2026-12-11";
const leo = { id: "a1", nome: "Leo Lima", categoria: "adulto", status: "ativo", emailPortal: "leo@x.com" };
const ana = { id: "k1", nome: "Ana Lima", categoria: "kids", status: "ativo", responsavel: { email: "leo@x.com" } };
const mens = (alunoId, vencimento, extra = {}) => ({ id: alunoId + vencimento, alunoId, vencimento, competencia: vencimento.slice(0, 7), valor: 200, ...extra });

test("21 dias de atraso bloqueiam; 20 ainda não", () => {
  assert.equal(DIAS_BLOQUEIO, 21);
  assert.equal(atrasoQueBloqueia({ mensalidades: [mens("a1", "2026-11-20")] }, leo, hoje)?.vencimento, "2026-11-20");
  assert.equal(atrasoQueBloqueia({ mensalidades: [mens("a1", "2026-11-21")] }, leo, hoje), null);
});

test("paga, ou com aviso de pagamento do aluno, não bloqueia; a mais antiga é a que conta", () => {
  assert.equal(atrasoQueBloqueia({ mensalidades: [mens("a1", "2026-10-10", { pagoEm: "2026-10-11" })] }, leo, hoje), null);
  assert.equal(atrasoQueBloqueia({ mensalidades: [mens("a1", "2026-10-10", { avisoPago: "2026-12-01" })] }, leo, hoje), null);
  const d = { mensalidades: [mens("a1", "2026-11-10"), mens("a1", "2026-10-10")] };
  assert.equal(atrasoQueBloqueia(d, leo, hoje).vencimento, "2026-10-10");
});

test("lista para o sino: só aluno ativo com login, com os dias de atraso", () => {
  const sem = { ...leo, id: "a2", emailPortal: "" }, trancado = { ...leo, id: "a3", status: "trancado", emailPortal: "t@x.com" };
  const d = { alunos: [leo, sem, trancado], mensalidades: [mens("a1", "2026-11-10"), mens("a2", "2026-11-10"), mens("a3", "2026-11-10")] };
  assert.deepEqual(bloqueadosPorAtraso(d, hoje), [{ id: "a1", nome: "Leo Lima", vencimento: "2026-11-10", dias: 31 }]);
});

test("acesso: perfil bloqueado sai do login da família; todos bloqueados → ativo:false", () => {
  const bloq = new Set(["k1"]);
  const { acessos } = acessosPorEmail([leo, ana], "gb", a => bloq.has(a.id));
  assert.deepEqual(Object.keys(acessos.get("leo@x.com").perfis), ["a1"]);
  assert.deepEqual(acessos.get("leo@x.com").kids, []);
  const so = acessosPorEmail([leo], "gb", () => true).acessos.get("leo@x.com");
  assert.equal(so.ativo, false);
});

test("telas: sincronia usa o bloqueio, sino e ficha mostram o porquê, portal fala em acesso pausado", () => {
  assert.ok(readFileSync("js/logica/portal-sincronia.js", "utf8").includes("atrasoQueBloqueia"));
  const app = readFileSync("js/app.js", "utf8");
  assert.ok(app.includes("bloqueadosPorAtraso") && app.includes("sem portal: mensalidade com mais de 3 semanas de atraso"));
  assert.ok(readFileSync("js/telas/portal-cartao.js", "utf8").includes("Acesso pausado"));
  assert.ok(readFileSync("js/aluno/entrar.js", "utf8").includes("acesso ao portal está pausado"));
});
