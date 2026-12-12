// Contrato por link: o aceite volta para o contrato do aluno; mensagem de envio (plano 2026-12-11, tarefa 7).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { receberAssinaturas, mensagemEnvio } from "../js/logica/contrato-recebe.js";

const assinatura = { nome: "Ana Souza", imagem: "nao", em: "2026-12-11T17:32:00.000Z", ip: "1.1.1.1", aparelho: "x", selo: "s".repeat(64) };
const dados = () => ({
  alunos: [{ id: "k1", nome: "João", autorizaImagem: true }],
  contratos: [{ id: "ct1", numero: "CTR-2026-101", alunoId: "k1", status: "pendente", token: "T", textoAssinar: "texto aceito" }]
});

test("aceite pelo link vira contrato assinado no aluno", () => {
  const d = dados();
  const r = receberAssinaturas(d, [{ token: "T", numero: "CTR-2026-101", status: "assinado", assinatura, expiraEmMs: Date.now() + 1e6 }]);
  assert.equal(r.mudou, true);
  assert.equal(d.contratos[0].status, "assinado");
  assert.equal(d.contratos[0].textoAssinado, "texto aceito");
  assert.equal(d.alunos[0].autorizaImagem, false);
});

test("link antigo (reenviado) não assina e é apagado; contrato já assinado não muda", () => {
  const d = dados();
  const r = receberAssinaturas(d, [{ token: "VELHO", numero: "CTR-2026-101", status: "assinado", assinatura, expiraEmMs: Date.now() + 1e6 }]);
  assert.equal(r.mudou, false);
  assert.equal(d.contratos[0].status, "pendente");
  assert.deepEqual(r.apagar, ["VELHO"]);
  d.contratos[0].status = "assinado";
  assert.equal(receberAssinaturas(d, [{ token: "T", numero: "CTR-2026-101", status: "assinado", assinatura, expiraEmMs: Date.now() + 1e6 }]).mudou, false);
});

test("mensagem de envio tem o link e o primeiro nome", () => {
  const m = mensagemEnvio({ academia: "GB Sobradinho", contratante: "Ana Souza", link: "https://bjjcore.com.br/contrato/#abc" });
  assert.ok(m.includes("https://bjjcore.com.br/contrato/#abc") && m.includes("Ana") && m.includes("GB Sobradinho"));
});

test("telas: enviar, receber e ver na ficha", () => {
  const f = readFileSync("js/telas/contrato-folha.js", "utf8");
  for (const s of ["Enviar para assinatura", "linkWhats", "receberAssinaturas", "rodapeAceite", "Imprimir / salvar PDF", "apagarLink"]) assert.ok(f.includes(s), s);
  assert.ok(readFileSync("js/telas/aluno.js", "utf8").includes("<h3>Contratos</h3>"));
  assert.ok(readFileSync("js/telas/index.js", "utf8").includes("buscarAssinaturas"));
});

test("revisão 3: o link assinado continua valendo para o cliente; só o vencido (ou de contrato reenviado) é apagado", () => {
  const d = dados(), agora = Date.parse("2026-12-12T00:00:00Z"), futuro = agora + 86400000;
  const r = receberAssinaturas(d, [{ token: "T", numero: "CTR-2026-101", status: "assinado", assinatura, expiraEmMs: futuro }], agora);
  assert.equal(r.mudou, true);
  assert.deepEqual(r.apagar, []);
  const r2 = receberAssinaturas(d, [
    { token: "T", numero: "CTR-2026-101", status: "assinado", assinatura, expiraEmMs: agora - 1 },
    { token: "P", numero: "CTR-X", status: "pendente", expiraEmMs: agora - 1 },
    { token: "VELHO", numero: "CTR-2026-101", status: "pendente", expiraEmMs: futuro }
  ], agora);
  assert.equal(r2.mudou, false);
  assert.deepEqual(r2.apagar.sort(), ["P", "T", "VELHO"]);
});

test("revisão 5: marcar como assinado na recepção apaga o link pendente", () => {
  const f = readFileSync("js/telas/contrato-folha.js", "utf8");
  assert.match(f, /#ct-assinar[\s\S]{0,400}apagarLink/);
});
