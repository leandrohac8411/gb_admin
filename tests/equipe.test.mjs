// Multiacademia (plano 2026-12-05, Task 6): equipe pela tela Permissões e menu pelo perfil.
import { test } from "node:test";
import assert from "node:assert/strict";
import { papelDoPerfil, telasDoPerfil, perfilDoEmail, telasPermitidas, rotaDaTela } from "../js/logica/equipe.js";

const perfis = [
  { id: "admin", nome: "Administrador", modulos: ["dashboard", "alunos", "financeiro", "config"] },
  { id: "professor", nome: "Professor", modulos: ["dashboard", "agenda", "alunos"] },
  { id: "recepcao", nome: "Recepção", modulos: ["dashboard", "financeiro"] }
];
const usuarios = [
  { id: "u1", nome: "Ana", email: "ana@x.com", perfilId: "professor", ativo: true },
  { id: "u2", nome: "Bia", email: "bia@x.com", perfilId: "recepcao", ativo: false }
];

test("papel no banco pelo perfil: administrador vira dono, o resto é equipe", () => {
  assert.equal(papelDoPerfil("admin"), "dono");
  assert.equal(papelDoPerfil("recepcao"), "equipe");
  assert.equal(papelDoPerfil(undefined), "equipe");
});

test("telas do perfil pela matriz da tela Permissões", () => {
  assert.deepEqual([...telasDoPerfil(perfis, "professor")].sort(), ["agenda", "alunos", "dashboard"]);
  assert.deepEqual([...telasDoPerfil(perfis, "sumiu")], []);
});

test("perfil pelo e-mail de quem entrou (só usuário ativo, sem diferenciar maiúsculas)", () => {
  assert.equal(perfilDoEmail(usuarios, "ANA@x.com"), "professor");
  assert.equal(perfilDoEmail(usuarios, "bia@x.com"), null);
  assert.equal(perfilDoEmail(usuarios, "ninguem@x.com"), null);
});

test("telas permitidas: dono e dono do BJJ Core veem tudo; equipe, o que o perfil marca", () => {
  assert.equal(telasPermitidas({ usuarios, perfis, email: "ana@x.com", papel: "dono" }), null);
  assert.equal(telasPermitidas({ usuarios, perfis, email: "ana@x.com", papel: "equipe", superadmin: true }), null);
  assert.deepEqual([...telasPermitidas({ usuarios, perfis, email: "ana@x.com", papel: "equipe" })].sort(), ["agenda", "alunos", "dashboard"]);
  // Equipe sem usuário cadastrado (ou desativado): só o Dashboard.
  assert.deepEqual([...telasPermitidas({ usuarios, perfis, email: "bia@x.com", papel: "equipe" })], ["dashboard"]);
});

test("tela de detalhe usa a permissão da lista (ficha do aluno = Alunos, página do evento = Eventos)", () => {
  assert.equal(rotaDaTela("aluno"), "alunos");
  assert.equal(rotaDaTela("evento"), "eventos");
  assert.equal(rotaDaTela("financeiro"), "financeiro");
});

test("perfil Estagiário: recepção sem financeiro, entra nas academias que ainda não têm", async () => {
  const { PERFIL_ESTAGIARIO, completarPerfis } = await import("../js/logica/equipe.js");
  const m = PERFIL_ESTAGIARIO.modulos;
  for (const t of ["dashboard", "checkins", "alunos", "contratos", "prospects", "comunicacao", "acompanhamentos"]) assert.ok(m.includes(t), t);
  for (const t of ["financeiro", "relatorios", "planos", "produtos", "permissoes", "config", "professores"]) assert.ok(!m.includes(t), t);
  const perfis = [{ id: "admin", nome: "Administrador", modulos: [] }];
  assert.equal(completarPerfis(perfis), true);
  assert.equal(perfis.at(-1).id, "estagiario");
  assert.equal(perfis.at(-1).nome, "Estagiário");
  assert.equal(completarPerfis(perfis), false, "já tem: não mexe");
  const editado = [{ id: "estagiario", nome: "Estagiário", modulos: ["dashboard"] }];
  completarPerfis(editado);
  assert.deepEqual(editado[0].modulos, ["dashboard"], "o que o dono mudou fica");
});
