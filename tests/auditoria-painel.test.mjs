// Auditoria no painel: cada salvar de pessoa vira um registro; o que o sistema faz sozinho, não.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gerarDados } from "../js/dados-ficticios.js";
import { paraDocs, semear } from "../js/logica/baldes.js";
import { ligarStoreAoBanco } from "../js/logica/painel-store.js";

const docsIniciais = () => paraDocs(semear(gerarDados("2026-11-24"), {}));
const montar = () => {
  const registros = [], gravados = [];
  const store = { dados: null, novoId: p => `${p}n` };
  const ctl = ligarStoreAoBanco(store, { gravar: e => { gravados.push(e); return Promise.resolve(); }, avisar: () => {}, usuario: { nome: "Stephany" }, registrar: itens => registros.push(itens) });
  ctl.aplicar({ docs: docsIniciais(), rostos: [] });
  return { store, ctl, registros, gravados };
};

test("editar um aluno registra quem mudou o quê", () => {
  const { store, registros } = montar();
  const a = store.dados.alunos[0];
  a.telefone = "61999990000";
  store.salvar();
  assert.equal(registros.length, 1);
  const [i] = registros[0];
  assert.equal(i.tipo, "editou");
  assert.equal(i.colecao, "alunos");
  assert.equal(i.rotulo, a.nome);
  assert.ok(i.mudancas.some(m => m.campo === "telefone" && m.depois === "61999990000"));
});

test("excluir guarda a cópia", () => {
  const { store, registros } = montar();
  const a = store.dados.alunos.shift();
  store.salvar();
  const i = registros[0].find(x => x.id === a.id);
  assert.equal(i.tipo, "excluiu");
  assert.equal(i.copia.nome, a.nome);
});

test("gravação do sistema não vira registro, mas grava", () => {
  const { store, registros, gravados } = montar();
  store.dados.alunos[0].telefone = "6100000000";
  store.salvar({ sistema: true });
  assert.equal(registros.length, 0);
  assert.equal(gravados.length, 1);
});

test("mudança vinda de outro aparelho não aparece como edição de quem está com o painel aberto", () => {
  const { store, ctl, registros } = montar();
  const docs = docsIniciais();
  const id = Object.keys(docs.alunos.itens)[0];
  docs.alunos.itens[id] = { ...docs.alunos.itens[id], nome: "Mudado em outro aparelho" };
  ctl.aplicar({ docs, rostos: [] });
  store.salvar();
  assert.equal(registros.length, 0);
});

test("as gravações automáticas usam salvar({ sistema: true })", () => {
  const sinc = readFileSync("js/logica/portal-sincronia.js", "utf8");
  assert.doesNotMatch(sinc, /store\.salvar\(\)/);
  const idx = readFileSync("js/telas/index.js", "utf8");
  assert.match(idx, /store\.dados\.mensalidades\.push\(\.\.\.novas\);\n  store\.salvar\(\{ sistema: true \}\);/);
  assert.match(idx, /atualizarModelosMsg\(store\.dados\.modelosMsg\)\]\.some\(Boolean\)\) store\.salvar\(\{ sistema: true \}\);/);
  assert.match(idx, /store\.salvar = \(opcoes\) => \{ const ok = salvarPainel\(opcoes\)/);
  assert.match(idx, /store\.salvar = \(opcoes\) => \{ const ok = salvarComResumo\(opcoes\)/);
  assert.match(idx, /deveRegistrarEntrada\(localStorage, "painel"/);
});
