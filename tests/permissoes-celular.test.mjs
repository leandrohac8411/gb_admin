// Permissões no celular: cartão de cada usuário com o perfil no canto de cima e os botões grandes embaixo;
// a matriz "O que cada perfil acessa" cabe na largura (sem cortar colunas).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const tela = readFileSync("js/telas/admin.js", "utf8");
const css = readFileSync("css/admin.css", "utf8");
const bloco = css.slice(css.indexOf("/* Permissões no celular */"));

test("linhas de usuário com as partes marcadas", () => {
  for (const c of ["us-nome", "us-email", "us-perfil", "us-status", "us-acoes"]) assert.ok(tela.includes(`class="${c}`) || tela.includes(`class="cheia ${c}`) || tela.includes(`class="num ${c}`), c);
  assert.ok(tela.includes('id="tab-usuarios"'));
});

test("celular: nome na largura toda, perfil ao lado do status e botões grandes embaixo", () => {
  assert.ok(css.includes("/* Permissões no celular */"));
  assert.ok(bloco.includes('grid-template-areas:"nome nome" "email email" "status perfil" "acoes acoes"'));
  assert.ok(bloco.includes("#tab-usuarios td.us-acoes{grid-area:acoes;display:grid;grid-template-columns:1fr 1fr"));
  assert.ok(bloco.includes("#tab-usuarios td.us-acoes .btn{width:100%"));
});

test("celular: matriz na largura do cartão", () => {
  assert.ok(bloco.includes(".tabela.matriz{table-layout:fixed;width:100%}"));
});

test("admin.css com versão nova", () => {
  assert.ok(readFileSync("index.html", "utf8").includes("admin.css?v=20261216c"));
});

test("botões nas cores da Gracie Barra: Editar azul, Desativar vermelho, Ativar verde", () => {
  assert.ok(tela.includes('<button class="btn gb-azul peq" data-editar='));
  assert.ok(tela.includes('`btn ${u.ativo ? "gb-vermelho" : "gb-verde"} peq`'));
  assert.ok(css.includes(".btn.gb-azul{background:var(--blue);color:#fff;border:0}"));
  assert.ok(css.includes(".btn.gb-vermelho{background:var(--red);color:#fff;border:0}"));
  assert.ok(css.includes(".btn.gb-verde{background:var(--good);color:#fff;border:0}"));
});

test("usuário inativo: só os dados apagados, botões vivos", () => {
  assert.ok(tela.includes(`<tr\${u.ativo ? "" : ' class="inativo"'}>`));
  assert.ok(css.includes("#tab-usuarios tr.inativo td:not(.us-acoes){opacity:.55}"));
});

test("perfil como etiqueta sóbria (sem pílula lilás): filete vermelho no Administrador, azul nos outros", () => {
  assert.ok(tela.includes('<span class="perfil-tag${u.perfilId === "admin" ? " admin" : ""}">'));
  assert.ok(!tela.includes('<td class="us-perfil"><span class="pill info">'));
  assert.ok(css.includes(".perfil-tag{display:inline-block;font-size:10.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--fg);padding:2px 0 2px 8px;border-left:3px solid var(--blue)}"));
  assert.ok(css.includes(".perfil-tag.admin{border-left-color:var(--red)}"));
});

test("nome completo do usuário (quebra linha em vez de cortar com reticências)", () => {
  assert.ok(css.includes("#tab-usuarios .pessoa b{white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:break-word}"));
});

test("nome ocupa a largura toda: a área 'nome nome' não é desfeita por grid-column", () => {
  assert.ok(bloco.includes("#tab-usuarios td.us-nome{grid-area:nome;min-width:0}"));
  assert.ok(!bloco.includes("td.us-nome{grid-area:nome;grid-column:auto"));
});

test("matriz no celular: nomes dos perfis na vertical (nunca se sobrepõem) e título empilhado", () => {
  assert.ok(tela.includes('<div class="card card-matriz" style="overflow-x:auto">'));
  assert.ok(bloco.includes(".card-matriz .card-cab{flex-direction:column;align-items:flex-start;gap:2px}"));
  assert.ok(tela.includes('<th style="text-align:center"><span>${esc(p.nome)}'));
  assert.ok(bloco.includes(".tabela.matriz th span{display:inline-block;writing-mode:vertical-rl;transform:rotate(180deg)"));
});

test("asterisco: ADMINISTRADOR* na matriz remete à nota '* Administrador tem acesso total'", () => {
  assert.ok(tela.includes('<small>* Administrador tem acesso total</small>'));
  assert.ok(tela.includes('<span>${esc(p.nome)}${p.id === "admin" ? "*" : ""}</span>'));
});

test("iPhone: campo de data não passa da coluna", async () => {
  const { readFile } = await import("node:fs/promises");
  const css = await readFile(new URL("../css/admin.css", import.meta.url), "utf8");
  assert.match(css, /input\[type="date"\]\.input[^{]*\{-webkit-appearance:none;appearance:none;display:block;min-width:0;max-width:100%/);
  assert.match(css, /\.field\{min-width:0\}/);
});
