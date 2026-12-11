// Funil de prospects: arrastar o cartão para outra coluna, como no Trello (computador).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { acaoAoSoltar } from "../js/logica/prospects.js";

test("soltar em outra etapa aberta: só move", () => {
  assert.equal(acaoAoSoltar("novo", "contato"), "mover");
  assert.equal(acaoAoSoltar("contato", "novo"), "mover");
  assert.equal(acaoAoSoltar("experimental", "perdido"), "mover");
  assert.equal(acaoAoSoltar("perdido", "contato"), "mover");
});
test("soltar na aula experimental: abre a escolha de dia e turma", () => {
  assert.equal(acaoAoSoltar("novo", "experimental"), "agendar");
});
test("soltar em matriculados: abre o cadastro do aluno", () => {
  assert.equal(acaoAoSoltar("experimental", "matriculado"), "matricular");
  assert.equal(acaoAoSoltar("contato", "matriculado"), "matricular");
});
test("mesma coluna, matriculado ou etapa desconhecida: nada", () => {
  assert.equal(acaoAoSoltar("novo", "novo"), null);
  assert.equal(acaoAoSoltar("matriculado", "contato"), null);
  assert.equal(acaoAoSoltar("novo", "xyz"), null);
});
test("tela: cartão arrastável e colunas recebem o cartão", () => {
  const s = readFileSync("js/telas/operacao.js", "utf8");
  assert.ok(s.includes('draggable="${id === "matriculado" ? "false" : "true"}"'));
  assert.ok(s.includes('data-etapa="${id}"'));
  assert.ok(s.includes("acaoAoSoltar(arrastado.etapa, col.dataset.etapa)"));
  assert.ok(s.includes("const acao = acaoAoSoltar(p.etapa, para);"));
  const css = readFileSync("css/admin.css", "utf8");
  assert.ok(css.includes(".etapa.alvo{"));
  assert.ok(css.includes(".prospect.arrastando{"));
});

test("celular: etapas em dropdown (Novos começa aberta) e segurar para arrastar até o título", () => {
  const s = readFileSync("js/telas/operacao.js", "utf8");
  assert.ok(s.includes('const etapasAbertas = new Set(["novo"]);'));
  assert.ok(s.includes('<div class="etapa${etapasAbertas.has(id) ? " aberta" : ""}" data-etapa="${id}"><h4 role="button" tabindex="0" aria-expanded="${etapasAbertas.has(id)}">'));
  assert.ok(s.includes('if (e.pointerType !== "touch") return;'));
  assert.ok(s.includes("const SEGURAR_MS = 450;"));
  const css = readFileSync("css/admin.css", "utf8");
  assert.ok(css.includes(".funil .etapa:not(.aberta)>.prospect,.funil .etapa:not(.aberta)>.vazio{display:none}"));
  assert.ok(css.includes(".prospect-fantasma{"));
});
