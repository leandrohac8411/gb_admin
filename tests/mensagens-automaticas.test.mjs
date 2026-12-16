// Modelos de mensagem: deixam claro que são automáticas (menos o aniversário, que é pessoal);
// academias com o texto de exemplo antigo recebem o novo, o que foi editado fica.
import { test } from "node:test";
import assert from "node:assert/strict";
import { MODELOS_MSG, atualizarModelosMsg } from "../js/dados-extras.js";
import { gerarDados } from "../js/dados-ficticios.js";

const ASSINATURA = /Mensagem automática da \{\{academia\}\}/;

test("modelos de exemplo: todos avisam que são automáticos, menos o aniversário", () => {
  const m = gerarDados("2026-12-16").modelosMsg;
  assert.equal(m.length, MODELOS_MSG.length);
  for (const x of m) {
    if (x.id === "msg4") { assert.ok(!ASSINATURA.test(x.texto), "aniversário é pessoal"); assert.ok(x.texto.length > 120); }
    else assert.match(x.texto, ASSINATURA, x.nome);
  }
});

test("academia antiga: troca só o texto que ainda é o de exemplo", () => {
  const lista = [
    { id: "msg3", texto: "Oi, {{primeiro}}! Lembrete: a mensalidade de {{valor}} está em aberto. Qualquer dúvida, fale com a recepção." },
    { id: "msg2", texto: "Texto que o dono escreveu" },
    { id: "x9", texto: "Outro" }
  ];
  assert.equal(atualizarModelosMsg(lista), true);
  assert.match(lista[0].texto, ASSINATURA);
  assert.equal(lista[1].texto, "Texto que o dono escreveu");
  assert.equal(atualizarModelosMsg(lista), false, "segunda vez: nada muda");
});

test("cobrança do inadimplente: modelo financeiro preenchido, no telefone de quem paga", async () => {
  const { mensagemDeCobranca } = await import("../js/logica/modelos.js");
  const d = gerarDados("2026-12-16");
  const adulto = d.alunos.find(a => a.categoria !== "kids" && a.telefone);
  const m = mensagemDeCobranca(adulto, d, "2026-12-16");
  assert.equal(m.telefone, adulto.telefone);
  assert.match(m.texto, new RegExp(`^Oi, ${adulto.nome.split(" ")[0]}! Consta em aberto`));
  assert.match(m.texto, /Mensagem automática da /);
  const kid = d.alunos.find(a => a.categoria === "kids" && a.responsavel?.telefone);
  assert.equal(mensagemDeCobranca(kid, d, "2026-12-16").telefone, kid.responsavel.telefone);
  assert.equal(mensagemDeCobranca(adulto, { ...d, modelosMsg: [] }, "2026-12-16").texto.includes("em aberto"), true, "sem modelo: texto padrão");
});
