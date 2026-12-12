// Link do contrato: token, cópia pública sem CPF completo, assinatura guardada no aluno e regras (plano 2026-12-11, tarefa 4).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { novoToken, textoParaAssinar, copiaPublica, aplicarAssinatura, textoComImagem } from "../js/logica/contrato-link.js";
import { CONTRATO_PADRAO } from "../js/logica/contrato-padrao.js";

const d = { planos: [{ id: "Mensal", nome: "Mensal", valor: 220 }], checkins: [],
  config: { academia: { nome: "GB Sobradinho", cidade: "Brasília - DF", logo: "data:image/png;base64,AAAA" } } };
const aluno = () => ({ id: "a1", categoria: "adulto", nome: "Leo Lima", desde: "2024-01-01", faixa: "azul", plano: "Mensal", valor: 220, vencimentoDia: 5,
  cpf: "52998224725", endereco: "Rua 2", emailPortal: "leo@x.com", telefone: "61988887777", autorizaImagem: true });

test("token: 32 letras e números", () => {
  assert.match(novoToken(), /^[A-Za-z0-9]{32}$/);
  assert.notEqual(novoToken(), novoToken());
});

test("cópia pública: CPF mascarado, logo e nome da academia, 30 dias", () => {
  const ct = { id: "ct1", numero: "CTR-2026-101", alunoId: "a1", modeloId: "contrato-padrao" };
  const c = copiaPublica({ ct, aluno: aluno(), d, hojeISO: "2026-12-11", modelo: CONTRATO_PADRAO, academiaId: "gb", agoraMs: 1000 });
  const j = JSON.stringify(c);
  assert.ok(!j.includes("52998224725") && !j.includes("529.982.247-25"));
  assert.ok(c.texto.includes("***.982.247-**"));
  assert.equal(c.expiraEmMs - 1000, 30 * 86400000);
  assert.equal(c.status, "pendente");
  assert.equal(c.academia, "GB Sobradinho");
  assert.equal(c.logo, "data:image/png;base64,AAAA");
  assert.equal(c.contratante, "Leo Lima");
  assert.equal(c.numero, "CTR-2026-101");
  assert.ok(textoParaAssinar(aluno(), d, "2026-12-11", CONTRATO_PADRAO).includes("529.982.247-25"));
});

test("assinatura: o texto aceito fica congelado no contrato e a imagem segue a escolha", () => {
  const a = aluno(), ct = { status: "pendente", token: "T", textoAssinar: textoParaAssinar(a, d, "2026-12-11", CONTRATO_PADRAO) };
  const antes = ct.textoAssinar;
  aplicarAssinatura(ct, a, { token: "T", status: "assinado", assinatura: { nome: "Leo Lima", imagem: "nao", em: "2026-12-11T17:32:00.000Z", ip: "1.1.1.1", aparelho: "x", selo: "s".repeat(64) } });
  assert.equal(ct.status, "assinado");
  assert.equal(ct.textoAssinado, textoComImagem(antes, "nao"));
  assert.equal(ct.assinadoEm, "2026-12-11");
  assert.equal(ct.assinatura.ip, "1.1.1.1");
  assert.equal(a.autorizaImagem, false);
  a.cpf = "00000000000";
  assert.equal(ct.textoAssinado, textoComImagem(antes, "nao"));
});

test("regras: link lido por quem tem o token, sem listar; aceite estreito", () => {
  const r = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
  const i = r.indexOf("match /contratosLink/{token}");
  assert.ok(i > 0);
  const b = r.slice(i, r.indexOf("\n    }", i));
  assert.doesNotMatch(b, /allow read/);
  assert.match(b, /allow list: if superadmin\(\) \|\| membro\(resource\.data\.academiaId\);/);
  assert.match(b, /resource\.data\.status == 'pendente'/);
  assert.match(b, /request\.time < resource\.data\.expiraEm/);
  assert.match(b, /affectedKeys\(\)\.hasOnly\(\['status', 'assinatura'\]\)/);
  assert.match(b, /assinatura\.em == request\.time/);
  assert.match(b, /assinatura\.imagem in \['autoriza', 'nao'\]/);
  assert.match(b, /allow create: if \(superadmin\(\) \|\| membro\(request\.resource\.data\.academiaId\)\)/);
  assert.match(b, /allow delete: if superadmin\(\) \|\| membro\(resource\.data\.academiaId\);/);
  assert.ok(i < r.indexOf("match /{caminho=**}"));
});

// ---- Correções da revisão final ----
test("revisão 1: a hora carimbada pelo servidor fica guardada (o selo pode ser conferido)", () => {
  const a = aluno(), ct = { status: "pendente", token: "T", textoAssinar: "x" };
  aplicarAssinatura(ct, a, { token: "T", status: "assinado", assinatura: { nome: "Leo Lima", imagem: "autoriza", em: "2026-12-11T17:32:01.000Z", carimboEm: "2026-12-11T17:32:00Z", ip: "1.1.1.1", aparelho: "x", selo: "s".repeat(64) } });
  assert.equal(ct.assinatura.carimboEm, "2026-12-11T17:32:00Z");
  const r = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
  assert.match(r, /assinatura\.keys\(\)\.hasOnly\(\['nome', 'imagem', 'em', 'carimboEm', 'ip', 'aparelho', 'selo', 'codigo', 'cpf'\]\)/);
  assert.ok(readFileSync("js/contrato/app.js", "utf8").includes("carimboEm"));
});

test("revisão 2: a cláusula de imagem do texto assinado é a escolha feita no aceite", () => {
  const a = aluno(); // cadastro: autoriza
  const texto = textoParaAssinar(a, d, "2026-12-11", CONTRATO_PADRAO);
  assert.ok(texto.includes("o CONTRATANTE {{imagem}} o uso"));
  const pub = copiaPublica({ ct: { numero: "N" }, aluno: a, d, hojeISO: "2026-12-11", modelo: CONTRATO_PADRAO, academiaId: "gb", agoraMs: 0 });
  assert.ok(pub.texto.includes("{{imagem}}"));
  const ct = { status: "pendente", token: "T", textoAssinar: texto };
  aplicarAssinatura(ct, a, { token: "T", status: "assinado", assinatura: { nome: "Leo Lima", imagem: "nao", em: "2026-12-11T17:32:00Z", ip: "1", aparelho: "x", selo: "s".repeat(64) } });
  assert.ok(ct.textoAssinado.includes("o CONTRATANTE não autoriza o uso"));
  assert.ok(!ct.textoAssinado.includes("{{imagem}}"));
});

test("revisão 4: o texto enviado usa os mesmos campos da prévia do modelo", async () => {
  const { varsDoModelo } = await import("../js/logica/contrato-link.js");
  const kid = { id: "k1", categoria: "kids", nome: "João Silva", desde: "2025-01-01", faixa: "branca", plano: "Mensal", valor: 180, responsavel: { nome: "Ana Souza", telefone: "61999999999" } };
  const doc1 = { id: "doc1", texto: "Eu, {{nome}}, responsável por {{crianca}}." };
  assert.equal(textoParaAssinar(kid, d, "2026-12-11", doc1), "Eu, Ana Souza, responsável por João.");
  assert.equal(varsDoModelo(doc1, kid, d, "2026-12-11").nome, "Ana Souza");
  assert.ok(readFileSync("js/telas/contrato-folha.js", "utf8").includes("varsDoModelo"));
});

test("revisão 5: link pendente vencido não é mais lido; ninguém precisa de 'if true'", () => {
  const r = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
  const i = r.indexOf("match /contratosLink/{token}"), b = r.slice(i, r.indexOf("\n    }", i));
  assert.match(b, /allow get: if resource == null \|\| request\.time < resource\.data\.expiraEm;/);
  assert.doesNotMatch(r, /if true/);
});
