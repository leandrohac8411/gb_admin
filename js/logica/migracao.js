// Migração da GB Sobradinho (dados na raiz do banco) para academias/gb-sobradinho. Sem Firebase: só lógica.
// Pode rodar de novo sem duplicar: tudo é por id, e os documentos já migrados são aceitos como entrada.
import { chaveDe } from "./baldes.js";
import { logoValida } from "./portal.js";

const copia = x => JSON.parse(JSON.stringify(x));
const colecaoDe = doc => doc.split("-")[0];

// Painel antigo → painel da academia: mensalidades divididas por ano da competência, resto igual,
// meta com migradoEm e, se a academia ainda não tem logo, a logo padrão (a da GB).
export function migrarDocsPainel(docsAntigos, { agora, logoPadrao } = {}) {
  const novos = {};
  for (const [doc, conteudo] of Object.entries(docsAntigos)) {
    if (colecaoDe(doc) !== "mensalidades") { novos[doc] = copia(conteudo); continue; }
    for (const [id, item] of Object.entries(conteudo?.itens || {})) {
      (novos[chaveDe("mensalidades", item)] ||= { itens: {} }).itens[id] = copia(item);
    }
  }
  if (novos.meta) novos.meta.migradoEm = agora;
  const academia = novos.config?.valor?.academia;
  if (academia && logoPadrao && !logoValida(academia.logo)) academia.logo = logoPadrao;
  return novos;
}

// Quantos itens por coleção (check-ins e mensalidades somados entre os documentos de mês/ano).
export function contarItens(docs) {
  const n = {};
  for (const [doc, conteudo] of Object.entries(docs)) {
    if (!conteudo?.itens || typeof conteudo.itens !== "object") continue;
    const c = colecaoDe(doc);
    n[c] = (n[c] || 0) + Object.keys(conteudo.itens).length;
  }
  return n;
}

export function conferir(antes, depois) {
  const diferencas = [...new Set([...Object.keys(antes), ...Object.keys(depois)])]
    .filter(c => (antes[c] || 0) !== (depois[c] || 0))
    .map(c => `${c}: ${antes[c] || 0} antes, ${depois[c] || 0} depois`);
  return { ok: diferencas.length === 0, diferencas };
}

export const acessoComAcademia = (acesso, academiaId) => ({ ...acesso, academiaId });

// O mesmo teto da regra do banco para o balde de alunos (ativos e inativos).
export const tetoDeAlunos = limite => limite * 2 + 50;

// Rosto só de quem está no painel (aluno ou professor) e foto só de turma que existe: a regra do banco
// confere isso e recusaria o lote inteiro. O que fica de fora aparece na conferência como "ignorados".
export function separarValidos(colecao, registros, painel) {
  const tem = (doc, id) => !!painel?.[doc]?.itens && Object.hasOwn(painel[doc].itens, id);
  const aceita = colecao === "rostos" ? id => tem("alunos", id) || tem("professores", id)
    : colecao === "fotos" ? (id, d) => tem("turmas", d?.turmaId) : () => true;
  const validos = {}, ignorados = [];
  for (const [id, d] of Object.entries(registros)) { if (aceita(id, d)) validos[id] = d; else ignorados.push(id); }
  return { validos, ignorados };
}

export { carimbarParaCopia, carimbarDiario } from "./carimbo.js";

// Copiar de novo com a academia já em uso: só entra o que falta. Item que já está lá (talvez editado
// depois) não é tocado; config e meta só entram se a academia ainda não tem. Gravar com merge.
export function faltantesNoPainel(novos, existentes) {
  const f = {};
  for (const [doc, conteudo] of Object.entries(novos)) {
    const la = existentes[doc];
    if (!la) { f[doc] = copia(conteudo); continue; }
    if (!conteudo?.itens) continue; // config e meta: já existem, ficam como estão
    const itens = Object.fromEntries(Object.entries(conteudo.itens).filter(([id]) => !Object.hasOwn(la.itens || {}, id)));
    if (Object.keys(itens).length) f[doc] = { itens: copia(itens) };
  }
  return f;
}

// Conferência: cada item antigo tem que estar na academia (na mesma coleção); itens novos não contam.
export function presencaNoPainel(docsAntigos, docsNovos) {
  const ids = docs => {
    const m = {};
    for (const [doc, c] of Object.entries(docs)) if (c?.itens && typeof c.itens === "object") {
      const col = colecaoDe(doc);
      for (const id of Object.keys(c.itens)) (m[col] ||= new Set()).add(id);
    }
    return m;
  };
  const antes = ids(docsAntigos), depois = ids(docsNovos);
  const diferencas = Object.entries(antes).map(([col, s]) => [col, [...s].filter(id => !depois[col]?.has(id)).length])
    .filter(([, n]) => n).map(([col, n]) => `${col}: falta${n > 1 ? "m" : ""} ${n} ite${n > 1 ? "ns antigos" : "m antigo"}`);
  return { ok: diferencas.length === 0, diferencas };
}
