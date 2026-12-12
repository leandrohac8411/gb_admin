// E-mails do login enviados pelo BJJ Core (api/email-conta.php), com o e-mail do Firebase de reserva.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { pedirEmail, emailConfirmacao, emailNovaSenha } from "../js/logica/email-proprio.js";

const temPhp = (() => { try { execFileSync("php", ["-v"], { stdio: "ignore" }); return true; } catch { return false; } })();
test("PHP: link da /conta, mensagem, assinatura e limite", { skip: !temPhp && "sem php nesta máquina" }, () => {
  const saida = execFileSync("php", ["tests/php/email-conta-teste.php"], { encoding: "utf8" });
  assert.match(saida, /^OK/m);
});

const resp = (status, corpo) => async () => ({ ok: status < 300, status, json: async () => corpo });
test("pedirEmail: enviado pelo BJJ Core", async () => {
  assert.equal(await pedirEmail({ tipo: "senha", email: "a@b.com" }, resp(200, { ok: true, enviado: true })), true);
});
test("pedirEmail: sem chave, erro ou PHP ausente → false (usa a reserva)", async () => {
  assert.equal(await pedirEmail({}, resp(503, { ok: false })), false);
  assert.equal(await pedirEmail({}, resp(500, { ok: false })), false);
  assert.equal(await pedirEmail({}, resp(404, null)), false);
  assert.equal(await pedirEmail({}, async () => { throw new Error("rede"); }), false);
  assert.equal(await pedirEmail({}, async () => ({ ok: true, status: 200, json: async () => { throw new Error("html"); } })), false);
});
test("pedirEmail: limite do servidor vira o erro de muitas tentativas", async () => {
  await assert.rejects(pedirEmail({}, resp(429, { ok: false })), e => e.code === "auth/too-many-requests");
});
test("confirmação: manda o token da conta; só usa o Firebase se o BJJ Core não enviar", async () => {
  const usuario = { getIdToken: async () => "TOK" };
  let corpo = null, reserva = 0;
  await emailConfirmacao(usuario, async () => { reserva++; }, "https://aluno.bjjcore.com.br/", async (u, o) => { corpo = JSON.parse(o.body); return { ok: true, status: 200, json: async () => ({ ok: true, enviado: true }) }; });
  assert.deepEqual(corpo, { tipo: "verificar", idToken: "TOK", voltar: "https://aluno.bjjcore.com.br/" });
  assert.equal(reserva, 0);
  await emailConfirmacao(usuario, async () => { reserva++; }, "x", resp(503, {}));
  assert.equal(reserva, 1);
});
test("nova senha: e-mail limpo; reserva só quando o BJJ Core não enviar", async () => {
  let corpo = null, reserva = 0;
  await emailNovaSenha("  A@B.com ", async () => { reserva++; }, "https://admin.bjjcore.com.br/", async (u, o) => { corpo = JSON.parse(o.body); return { ok: true, status: 200, json: async () => ({ ok: true, enviado: true }) }; });
  assert.deepEqual(corpo, { tipo: "senha", email: "a@b.com", voltar: "https://admin.bjjcore.com.br/" });
  assert.equal(reserva, 0);
  await emailNovaSenha("a@b.com", async () => { reserva++; }, "x", async () => { throw new Error("rede"); });
  assert.equal(reserva, 1);
});
test("apps usam o envio próprio nos três logins", () => {
  for (const f of ["js/nuvem/firebase.js", "js/aluno/nuvem.js", "js/professor/nuvem.js"]) {
    const s = readFileSync(f, "utf8");
    assert.ok(s.includes("emailConfirmacao("), f);
    assert.ok(s.includes("emailNovaSenha("), f);
  }
});
test("servidor: chave fora da pasta pública e arquivos internos da api bloqueados", () => {
  const lib = readFileSync("api/_email-conta.php", "utf8");
  assert.ok(lib.includes("dirname(__DIR__, 2) . '/segredos/firebase-admin.json'"));
  assert.ok(lib.includes("const EC_REMETENTE = 'noreply@bjjcore.com.br';"));
  assert.ok(readFileSync(".htaccess", "utf8").includes("RewriteRule ^api/_ - [F,L]"));
  assert.ok(existsSync("api/email-conta.php"));
  assert.ok(readFileSync("api/email-conta.php", "utf8").includes("['instalado' => ec_conta_servico() !== null]"));
});

test("subdomínios (admin., aluno., professor.) alcançam o PHP: atalho api e api/_ bloqueado", () => {
  const indice = execFileSync("git", ["ls-files", "-s", "admin/api", "aluno/api", "professor/api"], { encoding: "utf8" });
  for (const p of ["admin", "aluno", "professor"]) {
    assert.match(indice, new RegExp(`^120000 \\S+ 0\\t${p}/api$`, "m"), `${p}/api tem que ser atalho no git`);
    assert.equal(readFileSync(`${p}/api`, "utf8").trim(), "../api");
    assert.ok(readFileSync(`${p}/.htaccess`, "utf8").includes("RewriteRule ^api/_ - [F,L]"), `${p}/.htaccess`);
  }
});

test("/conta no celular: e-mail comprido quebra dentro da caixa (não empurra a tela)", () => {
  const css = readFileSync("css/conta.css", "utf8");
  assert.ok(css.includes("overflow-wrap:anywhere"));
  assert.ok(css.includes("min-width:0"));
  assert.ok(css.includes(".caixa{width:calc(100% - 32px);max-width:440px;") && !css.includes("width:min("));
  assert.ok(readFileSync("conta/index.html", "utf8").includes("conta.css?v=20261211a"));
});
