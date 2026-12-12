// Selo "Documento assinado eletronicamente" e página /validar/ (código de verificação conferido pelo servidor).
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { codigoDaEntrada, formatarCodigo, dataHoraBrasilia, htmlDoSelo, sha256Hex, pedidoDeValidacao } from "../js/logica/validacao.js";
import { aplicarAssinatura, copiaPublica } from "../js/logica/contrato-link.js";
import { CONTRATO_PADRAO } from "../js/logica/contrato-padrao.js";

const temPhp = (() => { try { execFileSync("php", ["-v"], { stdio: "ignore" }); return true; } catch { return false; } })();
test("PHP: código e selo de conferência", { skip: !temPhp && "sem php nesta máquina" }, () => {
  assert.match(execFileSync("php", ["tests/php/validacao-teste.php"], { encoding: "utf8" }), /^OK/);
});

test("código: digitado de qualquer jeito vira o código; inválido vira vazio", () => {
  assert.equal(codigoDaEntrada(" 7f3k-92qd-m4xa "), "7F3K92QDM4XA");
  assert.equal(codigoDaEntrada("#7F3K92QDM4XA"), "7F3K92QDM4XA");
  assert.equal(codigoDaEntrada("7F3K-92QD-M4X"), "");
  assert.equal(codigoDaEntrada("7F3K-92QD-M4X0"), ""); // 0 não existe no código
  assert.equal(formatarCodigo("7F3K92QDM4XA"), "7F3K-92QD-M4XA");
});

test("data e hora em Brasília", () => {
  assert.equal(dataHoraBrasilia("2026-12-12T18:42:05Z"), "12/12/2026 às 15:42");
  assert.equal(dataHoraBrasilia(""), "");
});

test("quadro do selo: nome, CPF mascarado, data, contrato, código e onde conferir; escapa HTML", () => {
  const h = htmlDoSelo({ nome: "Ana <b>Souza</b>", cpf: "***.456.789-**", em: "2026-12-12T18:42:00Z", numero: "CT-1", academia: "GB", codigo: "7F3K92QDM4XA" });
  for (const t of ["Documento assinado eletronicamente", "Ana &lt;b&gt;Souza&lt;/b&gt;", "CPF ***.456.789-**", "12/12/2026 às 15:42 (horário de Brasília)",
    "Contrato CT-1 · GB", "7F3K-92QD-M4XA", "bjjcore.com.br/validar"]) assert.ok(h.includes(t), t);
  assert.ok(h.startsWith('<div class="ct-selo">'));
  assert.ok(!htmlDoSelo({ nome: "Ana", em: "2026-12-12T18:42:00Z", numero: "CT-1", academia: "GB", codigo: "7F3K92QDM4XA" }).includes("CPF"));
});

test("impressão digital do texto (SHA-256) e pedido de validação", async () => {
  assert.equal(await sha256Hex("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  const p = await pedidoDeValidacao({ academia: "GB", numero: "CT-1", cpf: "***.456.789-**" }, "Ana Souza", "texto");
  assert.deepEqual(Object.keys(p).sort(), ["academia", "cpf", "hash", "nome", "numero"]);
  assert.equal(p.hash, await sha256Hex("texto"));
  assert.equal((await pedidoDeValidacao({ academia: "GB", numero: "CT-1" }, "Ana", "t")).cpf, "");
});

test("link leva o CPF mascarado; o painel guarda o código e o CPF da assinatura", () => {
  const d = { config: { academia: { nome: "GB" } }, planos: [], mensalidades: [] };
  const aluno = { id: "a", nome: "Leo Lima", categoria: "adulto", cpf: "52998224725", desde: "2026-12-01" };
  const c = copiaPublica({ ct: { numero: "N" }, aluno, d, hojeISO: "2026-12-12", modelo: CONTRATO_PADRAO, academiaId: "gb", agoraMs: 0 });
  assert.equal(c.cpf, "***.982.247-**");
  const ct = { status: "pendente", textoAssinar: "x" };
  aplicarAssinatura(ct, aluno, { assinatura: { nome: "Leo Lima", imagem: "autoriza", em: "2026-12-12T18:42:00Z", ip: "1", aparelho: "x", selo: "s", codigo: "7F3K92QDM4XA", cpf: "***.982.247-**" } });
  assert.equal(ct.assinatura.codigo, "7F3K92QDM4XA");
  assert.equal(ct.assinatura.cpf, "***.982.247-**");
});

test("telas: aceite grava link e validação juntos; painel e página mostram o selo", () => {
  const app = readFileSync("js/contrato/app.js", "utf8");
  assert.ok(app.includes("validacao: await pedidoDeValidacao(link, v.nome, textoFinal)"));
  assert.ok(app.includes("nuvem.assinarComValidacao(token, {"));
  assert.ok(app.includes("htmlDoSelo("));
  const nv = readFileSync("js/nuvem/contratos-link.js", "utf8");
  assert.ok(nv.includes("writeBatch(db)") && nv.includes('doc(db, "validacoes", codigo)'));
  const folha = readFileSync("js/telas/contrato-folha.js", "utf8");
  assert.ok(folha.includes("htmlDoSelo({ ...ct.assinatura, numero: ct.numero, academia: d.config?.academia?.nome || \"\" })"));
  for (const f of ["css/admin.css", "css/contrato.css"]) assert.ok(readFileSync(f, "utf8").includes(".ct-selo{"), f);
});

test("página /validar/: lê o código, busca e confere no servidor", () => {
  assert.ok(existsSync("validar/index.html"));
  const app = readFileSync("js/validar/app.js", "utf8");
  assert.ok(app.includes('getDoc(doc(db, "validacoes", codigo))'));
  assert.ok(app.includes('fetch("/api/validar.php"'));
  assert.ok(app.includes("codigoDaEntrada(location.hash)"));
  const ep = readFileSync("api/validar.php", "utf8");
  assert.ok(ep.includes("cb_validacao_confere($v, $segredo)") && !/firestore|googleapis/i.test(ep));
});

test("regras: validação só criada uma vez, lida pelo código; link e assinatura com código e CPF", () => {
  const r = readFileSync("firestore.rules", "utf8");
  const i = r.indexOf("match /validacoes/{codigo}"), b = r.slice(i, r.indexOf("\n    }", i));
  assert.ok(i > 0 && i < r.indexOf("match /{caminho=**}"));
  assert.match(b, /allow get: if codigo\.matches\('\^\[A-HJ-NP-Z2-9\]\{12\}\$'\);/);
  assert.match(b, /keys\(\)\.hasOnly\(\['academia', 'numero', 'nome', 'cpf', 'em', 'hash', 'selo'\]\)/);
  assert.match(b, /keys\(\)\.hasAll\(\['academia', 'numero', 'nome', 'cpf', 'em', 'hash', 'selo'\]\)/);
  assert.doesNotMatch(b, /allow (update|delete|list|read|write)/);
  assert.match(r, /assinatura\.keys\(\)\.hasOnly\(\['nome', 'imagem', 'em', 'carimboEm', 'ip', 'aparelho', 'selo', 'codigo', 'cpf'\]\)/);
  assert.match(r, /'contratante', 'cpf', 'status', 'expiraEm', 'criadoEm'\]\)/);
});

test("aceite sem a chave do carimbo: aviso claro em vez de 'tente de novo'", () => {
  const app = readFileSync("js/contrato/app.js", "utf8");
  assert.ok(app.includes('falha?.message === "carimbo 503" ? "A academia ainda não terminou de configurar a assinatura eletrônica. Avise a academia." : "Não deu para registrar agora. Tente de novo."'));
});
