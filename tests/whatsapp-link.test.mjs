// Telefone salvo vira atalho do WhatsApp: tocar abre a conversa com o número (e a mensagem, quando houver).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { numeroWhats, linkWhats } from "../js/logica/whatsapp.js";
import { telWhats, botaoWhats } from "../js/ui/whats.js";

test("número brasileiro em qualquer formato vira 55 + DDD + número", () => {
  assert.equal(numeroWhats("(61) 98123-4410"), "5561981234410");
  assert.equal(numeroWhats("61 3333-4444"), "556133334444");
  assert.equal(numeroWhats("061981234410"), "5561981234410");
  assert.equal(numeroWhats("+55 61 98123-4410"), "5561981234410");
  assert.equal(numeroWhats("5561981234410"), "5561981234410");
});
test("sem DDD, curto ou vazio: não vira link", () => {
  assert.equal(numeroWhats("98123-4410"), null);
  assert.equal(numeroWhats(""), null);
  assert.equal(numeroWhats(undefined), null);
  assert.equal(numeroWhats("123"), null);
});
test("link com e sem mensagem", () => {
  assert.equal(linkWhats("(61) 98123-4410"), "https://wa.me/5561981234410");
  assert.equal(linkWhats("(61) 98123-4410", "Oi João & cia"), "https://wa.me/5561981234410?text=Oi%20Jo%C3%A3o%20%26%20cia");
  assert.equal(linkWhats("123", "x"), null);
});
test("telefone na tela: link que abre em outra aba; inválido fica só o texto", () => {
  const h = telWhats("(61) 98123-4410");
  assert.ok(h.startsWith('<a class="whats" href="https://wa.me/5561981234410" target="_blank" rel="noopener"'));
  assert.ok(h.includes("(61) 98123-4410</a>"));
  assert.equal(telWhats("9812<b>"), "9812&lt;b&gt;");
  assert.equal(telWhats(""), "");
  assert.equal(botaoWhats("123"), "");
  assert.ok(botaoWhats("(61) 98123-4410", "Oi").includes('href="https://wa.me/5561981234410?text=Oi"'));
});
test("telas usam o atalho: ficha do aluno, prospects, comunicação, acompanhamentos e visitantes", () => {
  const ler = f => readFileSync(f, "utf8");
  assert.ok(ler("js/telas/aluno.js").includes("telWhats(a.telefone)"));
  assert.ok(ler("js/telas/aluno.js").includes("telWhats(a.responsavel?.telefone)"));
  assert.ok(ler("js/telas/operacao.js").includes("${telWhats(p.telefone)} · há"));
  assert.ok(ler("js/telas/operacao.js").includes("botaoWhats(p.telefone, modelo ? preencher(modelo.texto, p.vars) : \"\")"));
  assert.ok(ler("js/telas/gestao.js").includes("botaoWhats(x.a.telefone)"));
  assert.ok(ler("js/telas/checkins.js").includes("telWhats(p.telefone)"));
});

test("e-mails do login (verificação e nova senha) saem em português", () => {
  assert.ok(readFileSync("js/nuvem/firebase.js", "utf8").includes('if (auth) auth.languageCode = "pt-BR";'));
});
