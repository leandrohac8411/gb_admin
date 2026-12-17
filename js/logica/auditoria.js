// Auditoria (só o dono lê): o que cada gravação do painel mudou, em itens legíveis, e as frases da tela.
// Nada aqui fala com o banco: js/nuvem/auditoria.js grava e lê; a regra fica em firestore.rules.

const IGNORADOS = new Set(["_o", "atualizadoEm", "criadoEm"]);
const LIMITE_TEXTO = 2000;
export const HORAS_ENTRADA = 4;
export const DIAS_RETENCAO = 180;

const colecaoDoDoc = doc => String(doc).split("-")[0];
const ler = j => { try { return JSON.parse(j); } catch { return {}; } };
const igual = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

// Cópia que cabe no registro: imagem (data:...) e texto muito longo viram "(cortado)".
export function cortarCopia(x) {
  if (typeof x === "string") return x.startsWith("data:") || x.length > LIMITE_TEXTO ? "(cortado)" : x;
  if (Array.isArray(x)) return x.map(cortarCopia);
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, cortarCopia(v)]));
  return x;
}

function mudancas(antes, depois) {
  const campos = new Set([...Object.keys(antes || {}), ...Object.keys(depois || {})]);
  return [...campos].filter(c => !IGNORADOS.has(c) && !igual(antes?.[c], depois?.[c]))
    .map(campo => ({ campo, antes: cortarCopia(antes?.[campo] ?? null), depois: cortarCopia(depois?.[campo] ?? null) }));
}

// baseAntes: store.base antes do diff; escritas: a saída de diferencas() (js/logica/baldes.js).
export function itensDoSalvar(baseAntes, escritas, dados = {}) {
  const out = [];
  for (const e of escritas || []) {
    if (e.doc === "config") {
      const m = mudancas(ler(baseAntes?.config), e.valor);
      if (m.length) out.push({ tipo: "editou", colecao: "config", id: "config", rotulo: "Configurações", mudancas: m });
      continue;
    }
    const colecao = colecaoDoDoc(e.doc);
    for (const [id, valor] of Object.entries(e.itens || {})) {
      const anterior = baseAntes?.itens?.[e.doc]?.[id];
      if (valor === null) {
        if (!anterior) continue;
        const copia = cortarCopia(ler(anterior.j));
        out.push({ tipo: "excluiu", colecao, id, rotulo: rotuloDoItem(colecao, copia, dados), copia });
      } else if (!anterior) {
        out.push({ tipo: "criou", colecao, id, rotulo: rotuloDoItem(colecao, valor, dados) });
      } else {
        const m = mudancas(ler(anterior.j), valor);
        if (m.length) out.push({ tipo: "editou", colecao, id, rotulo: rotuloDoItem(colecao, valor, dados), mudancas: m });
      }
    }
  }
  return out;
}

const nomeDoAluno = (dados, id) => (dados?.alunos || []).find(a => a.id === id)?.nome || "";
const mesAno = comp => (/^\d{4}-\d{2}/.test(comp || "") ? `${comp.slice(5, 7)}/${comp.slice(0, 4)}` : "");

export function rotuloDoItem(colecao, item = {}, dados = {}) {
  const aluno = nomeDoAluno(dados, item.alunoId);
  const juntar = (...p) => p.filter(Boolean).join(" · ");
  switch (colecao) {
    case "mensalidades": return juntar(`${item.tipo === "matricula" ? "Matrícula" : "Mensalidade"} ${mesAno(item.competencia)}`.trim(), aluno);
    case "checkins": return juntar("Presença", item.data ? item.data.split("-").reverse().join("/") : "", aluno);
    case "graduacoes": return juntar("Graduação", item.faixa, aluno);
    case "turmas": return juntar(item.nome, item.horario);
    default: return item.nome || item.titulo || item.descricao || (aluno ? juntar(colecao, aluno) : "item");
  }
}

export const emLotes = (itens, max = 20) => Array.from({ length: Math.ceil((itens || []).length / max) }, (_, i) => itens.slice(i * max, (i + 1) * max));

// Uma entrada por pessoa e app a cada 4 horas: quem abre e fecha o celular não enche a lista.
export function deveRegistrarEntrada(armazenamento, app, uid, agoraMs = Date.now()) {
  const chave = `auditoria:entrou:${app}:${uid}`;
  let ultima = 0;
  try { ultima = Number(armazenamento?.getItem(chave)) || 0; } catch { /* sem armazenamento: registra */ }
  if (ultima && agoraMs - ultima < HORAS_ENTRADA * 3600e3) return false;
  try { armazenamento?.setItem(chave, String(agoraMs)); } catch { /* segue */ }
  return true;
}

// ---- Frases ----
const APPS = { painel: "no painel", professor: "no portal do professor", aluno: "no portal do aluno" };
export const ACOES = {
  "foto-aula": "postou a foto da aula", chamada: "lançou a presença", avaliacao: "avaliou alunos", troca: "trocou uma aula",
  evento: "criou um evento", checkin: "fez check-in", perfil: "editou o perfil", diario: "escreveu no Diário de Tatame",
  peso: "registrou o peso", inscricao: "respondeu a um evento", pagamento: "avisou um pagamento", "avaliou-aula": "avaliou a aula"
};
const ARTIGO = { alunos: "o aluno", professores: "o professor", turmas: "a turma", prospects: "o prospect", contratos: "o contrato",
  produtos: "o produto", eventos: "o evento", planos: "o plano", despesas: "a despesa", usuarios: "o usuário", perfis: "o perfil" };
const VERBO = { criou: "cadastrou", editou: "editou", excluiu: "excluiu" };
const CAMPOS = { pagoEm: "pago em", forma: "forma", valor: "valor", faixa: "faixa", status: "situação", vencimento: "vencimento",
  telefone: "telefone", nome: "nome", graus: "graus", planoId: "plano", turmaId: "turma", professorId: "professor" };

export const primeiroNome = nome => String(nome || "Alguém").trim().split(/\s+/)[0];
export function valorTexto(v) {
  if (v === null || v === undefined || v === "") return "vazio";
  if (typeof v === "boolean") return v ? "sim" : "não";
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v.split("-").reverse().join("/");
  if (typeof v === "object") return "(alterado)";
  return String(v);
}
export const campoTexto = c => CAMPOS[c] || c;
const alvoTexto = i => (ARTIGO[i.colecao] ? `${ARTIGO[i.colecao]} ${i.rotulo}` : i.rotulo);

export function fraseDoItem(i) {
  const base = `${VERBO[i.tipo] || i.tipo} ${alvoTexto(i)}`;
  if (i.tipo !== "editou" || !i.mudancas?.length) return base;
  const m = i.mudancas.slice(0, 2).map(x => `${campoTexto(x.campo)} ${valorTexto(x.antes)} → ${valorTexto(x.depois)}`).join(", ");
  return `${base}: ${m}${i.mudancas.length > 2 ? ` e mais ${i.mudancas.length - 2}` : ""}`;
}

export function frase(ev) {
  const quem = primeiroNome(ev.nome);
  if (ev.tipo === "entrou") return `${quem} entrou ${APPS[ev.app] || ""}`.trim();
  if (ev.tipo === "acao") return `${quem} ${ACOES[ev.acao] || ev.acao}`;
  const itens = ev.itens || [];
  if (itens.length === 1) return `${quem} ${fraseDoItem(itens[0])}`;
  const conta = {};
  for (const i of itens) conta[i.tipo] = (conta[i.tipo] || 0) + 1;
  return `${quem} ${Object.entries(conta).map(([t, n]) => `${VERBO[t] || t} ${n} ${n === 1 ? "item" : "itens"}`).join(", ")}`;
}
