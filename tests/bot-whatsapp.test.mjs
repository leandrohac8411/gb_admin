// Bot do WhatsApp: pedidos de aula experimental viram prospects; estado e números do cartão em Configurações.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { juntarPedidosBot, estadoDoBot, numerosDoBot, montarChave, hashDoSegredo, ORIGEM_BOT } from "../js/logica/bot-whatsapp.js";

const HOJE = "2026-12-14"; // segunda
const turmas = [{ id: "t19", diaSemana: 3, horario: "19:00", programa: "GB1", categoria: "adulto" },
  { id: "k17", diaSemana: 2, horario: "17:30", programa: "Kids", categoria: "kids" }];
let n = 0; const novoId = p => `${p}${++n}`;
const pedido = (x = {}) => ({ id: "b1", nome: "Marina Souza", telefone: "(61) 99999-1234", turmaId: "t19", data: "2026-12-16", ...x });

test("pedido do bot vira prospect em Aula experimental, origem WhatsApp, com a turma e o dia", () => {
  const d = { turmas, prospects: [] };
  const r = juntarPedidosBot(d, [pedido({ obs: "Nunca treinou" })], novoId, HOJE);
  assert.equal(r.mudou, true);
  assert.deepEqual(r.apagar, ["b1"]);
  const p = d.prospects[0];
  assert.equal(ORIGEM_BOT, "WhatsApp");
  assert.equal(p.origem, "WhatsApp");
  assert.equal(p.etapa, "experimental");
  assert.deepEqual(p.experimental, { data: "2026-12-16", turmaId: "t19" });
  assert.equal(p.categoria, "adulto");
  assert.equal(p.criadoEm, HOJE);
  assert.equal(p.interesse, "Aula experimental pelo WhatsApp");
  assert.equal(p.obs, "Nunca treinou");
});

test("mesmo telefone de um prospect em aberto: atualiza esse, não cria outro", () => {
  const d = { turmas, prospects: [{ id: "r9", nome: "Marina", telefone: "61 9999-91234", etapa: "contato", origem: "Instagram", obs: "" }] };
  juntarPedidosBot(d, [pedido()], novoId, HOJE);
  assert.equal(d.prospects.length, 1);
  assert.equal(d.prospects[0].etapa, "experimental");
  assert.equal(d.prospects[0].origem, "Instagram");
  assert.deepEqual(d.prospects[0].experimental, { data: "2026-12-16", turmaId: "t19" });
});

test("telefone de quem já se matriculou ou foi perdido: cria um prospect novo", () => {
  const d = { turmas, prospects: [{ id: "r9", nome: "Marina", telefone: "61999991234", etapa: "perdido" }] };
  juntarPedidosBot(d, [pedido()], novoId, HOJE);
  assert.equal(d.prospects.length, 2);
});

test("pedido com turma que não existe ou dia errado: só apaga, nada entra", () => {
  const d = { turmas, prospects: [] };
  const r = juntarPedidosBot(d, [pedido({ id: "x1", turmaId: "zz" }), pedido({ id: "x2", data: "2026-12-15" })], novoId, HOJE);
  assert.equal(d.prospects.length, 0);
  assert.equal(r.mudou, false);
  assert.deepEqual(r.apagar, ["x1", "x2"]);
});

test("kids: a categoria vem da turma; nome e obs cortados no tamanho", () => {
  const d = { turmas, prospects: [] };
  juntarPedidosBot(d, [pedido({ turmaId: "k17", data: "2026-12-15", nome: "x".repeat(200), obs: "y".repeat(900), nascimento: "2019-03-02" })], novoId, HOJE);
  const p = d.prospects[0];
  assert.equal(p.categoria, "kids");
  assert.equal(p.nascimento, "2019-03-02");
  assert.equal(p.nome.length, 80);
  assert.equal(p.obs.length, 300);
});

test("estado do bot: desligado, aguardando, funcionando e parado há N dias", () => {
  const agora = Date.parse("2026-12-14T15:00:00-03:00");
  assert.equal(estadoDoBot(null, null, agora).codigo, "desligado");
  assert.equal(estadoDoBot({ ativo: false, chaveHash: "a" }, null, agora).codigo, "desligado");
  assert.equal(estadoDoBot({ ativo: true, chaveHash: "a" }, null, agora).codigo, "aguardando");
  const f = estadoDoBot({ ativo: true, chaveHash: "a" }, { ultimoPedido: "2026-12-14T14:32:00-03:00" }, agora);
  assert.equal(f.codigo, "funcionando");
  const p = estadoDoBot({ ativo: true, chaveHash: "a" }, { ultimoPedido: "2026-12-10T10:00:00-03:00" }, agora);
  assert.equal(p.codigo, "parado");
  assert.equal(p.texto, "Parado há 4 dias");
});

test("números do cartão: agendadas no mês, viraram matrícula e recusados", () => {
  const d = { prospects: [{ origem: "WhatsApp", etapa: "matriculado" }, { origem: "WhatsApp", etapa: "experimental" }, { origem: "Instagram", etapa: "matriculado" }] };
  const st = { porMes: { "2026-12": 12, "2026-11": 4 }, recusadosPorMes: { "2026-12": 1 } };
  assert.deepEqual(numerosDoBot(d, st, HOJE), { agendadas: 12, matriculas: 1, deBot: 2, recusados: 1 });
  assert.deepEqual(numerosDoBot({ prospects: [] }, null, HOJE), { agendadas: 0, matriculas: 0, deBot: 0, recusados: 0 });
});

test("chave: <academia>.<segredo de 32>, guarda só o hash sha-256 e os 4 últimos", async () => {
  const bytes = new Uint8Array(24).map((_, i) => i * 7);
  const c = montarChave("gbsob", bytes);
  assert.match(c.chave, /^gbsob\.[A-Za-z0-9_-]{32}$/);
  assert.equal(c.fim, c.chave.slice(-4));
  const h = await hashDoSegredo(c.chave.split(".")[1]);
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.equal(h, await hashDoSegredo(c.chave.split(".")[1]));
});

test("tela: Configurações tem o Bot do WhatsApp e Prospects tem a origem WhatsApp", async () => {
  assert.match(await readFile(new URL("../js/telas/admin.js", import.meta.url), "utf8"), /montarBot\(\$bot, store\)/);
  const adm = await readFile(new URL("../js/telas/config-bot.js", import.meta.url), "utf8");
  for (const t of ["Bot do WhatsApp", "Gerar nova", "Testar agora", "Como configurar o bot", "Últimos pedidos do bot", "api/bot.php"]) assert.ok(adm.includes(t), t);
  const op = await readFile(new URL("../js/telas/operacao.js", import.meta.url), "utf8");
  assert.match(op, /"WhatsApp"/);
  const idx = await readFile(new URL("../js/telas/index.js", import.meta.url), "utf8");
  assert.match(idx, /ouvirPedidosBot/);
});

const temPhp = (() => { try { execFileSync("php", ["-v"], { stdio: "ignore" }); return true; } catch { return false; } })();
test("PHP: chave, aulas da grade, validação do pedido e formato do Firestore", { skip: !temPhp && "sem php nesta máquina" }, () => {
  const saida = execFileSync("php", ["tests/php/bot-teste.php"], { encoding: "utf8" });
  assert.match(saida, /^OK/m, saida);
});

test("Testar agora: diz em que passo o servidor parou", async () => {
  const { explicarTeste } = await import("../js/logica/bot-whatsapp.js");
  assert.match(explicarTeste(200, { ok: true, ligado: true }), /^Tudo certo/);
  assert.match(explicarTeste(200, { ok: true, ligado: false }), /desligado/);
  assert.match(explicarTeste(503, {}), /falta instalar a chave do Firebase/);
  assert.match(explicarTeste(500, { etapa: "token", detalhe: "400 invalid_grant" }), /Google recusou a chave.*invalid_grant/);
  assert.match(explicarTeste(500, { etapa: "firestore", detalhe: "403 PERMISSION_DENIED" }), /permissão no Firestore.*Cloud Datastore User/);
  assert.match(explicarTeste(500, { etapa: "firestore", detalhe: "403 SERVICE_DISABLED" }), /API do Firestore/);
  assert.match(explicarTeste(500, {}), /\(500\)/);
});

test("Configurações em abas: Academia, Graduação, Avaliações, Currículo e backup e, por último, a API", async () => {
  const s = await readFile(new URL("../js/telas/admin.js", import.meta.url), "utf8");
  assert.match(s, /\[\["academia", "Academia"\], \["graduacao", "Graduação"\], \["avaliacoes", "Avaliações"\], \["curriculo", "Currículo e backup"\], \.\.\.\(temBot \? \[\["api", "API"\]\] : \[\]\)\]/);
  for (const k of ["academia", "graduacao", "avaliacoes", "curriculo", "api"]) assert.ok(s.includes(`data-painel="${k}"`), k);
  assert.match(s, /el\.querySelector\("\.cfg-salvar"\)\.hidden = !\["academia", "graduacao", "avaliacoes"\]\.includes\(k\)/);
});
