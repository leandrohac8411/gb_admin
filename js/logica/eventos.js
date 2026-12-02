// Página do evento: graduação (quem troca de faixa, quem pega grau), campeonato (categorias e medalhas)
// e confraternização (acompanhantes e pagamento). Os dados de cada participante ficam em ev.detalhes[alunoId].
import { aptidao, idadeEm, ehKids, graduarAluno } from "./graduacao.js";
import { categoriaIdade, categoriaPeso } from "./categorias.js";
import { nomeFaixa } from "../ui/faixa.js";

export const MEDALHAS = { ouro: "Ouro", prata: "Prata", bronze: "Bronze", participou: "Participou" };
export const EMOJI_MEDALHA = { ouro: "🥇", prata: "🥈", bronze: "🥉", participou: "🎽" };

export function detalhe(ev, alunoId) {
  if (!ev.detalhes || typeof ev.detalhes !== "object") ev.detalhes = {};
  if (!ev.detalhes[alunoId]) ev.detalhes[alunoId] = {};
  return ev.detalhes[alunoId];
}
const lerDetalhe = (ev, id) => ev.detalhes?.[id] || {};
const porNome = (a, b) => a.aluno.nome.localeCompare(b.aluno.nome, "pt-BR");

export function gruposGraduacao(ev, alunos, checkins, hoje) {
  const mapa = new Map(alunos.map(a => [a.id, a]));
  const feitos = new Map((ev.graduados || []).map(g => [g.alunoId, g]));
  const g = { faixa: [], grau: [], naoAptos: [], graduados: [] };
  for (const id of ev.inscritos || []) {
    const aluno = mapa.get(id);
    if (!aluno) continue;
    if (feitos.has(id)) { g.graduados.push({ aluno, ...feitos.get(id) }); continue; }
    const apt = aptidao(aluno, checkins, hoje);
    if (apt.tipo === "faixa") g.faixa.push({ aluno, proxima: apt.proximaFaixa });
    else if (apt.tipo === "grau") g.grau.push({ aluno, proximoGrau: (Number(aluno.graus) || 0) + 1 });
    else g.naoAptos.push({ aluno, faltamAulas: apt.faltamAulas });
  }
  Object.values(g).forEach(l => l.sort(porNome));
  return g;
}

// escolhas: [{ id, tipo: "grau" | "faixa", proxima? }]. Devolve quantos foram graduados agora.
export function aplicarGraduacoes(d, ev, escolhas, hoje) {
  ev.graduados = Array.isArray(ev.graduados) ? ev.graduados : [];
  let n = 0;
  for (const e of escolhas) {
    const a = d.alunos.find(x => x.id === e.id);
    if (!a || ev.graduados.some(g => g.alunoId === a.id)) continue;
    if (!graduarAluno(d, a, e, hoje, ev.id ? { eventoId: ev.id } : {})) continue;
    ev.graduados.push({ alunoId: a.id, tipo: e.tipo, faixa: a.faixa, graus: a.graus });
    n++;
  }
  return n;
}

export function categoriaSugerida(aluno, hoje) {
  const partes = [nomeFaixa(aluno.faixa)];
  if (ehKids(aluno)) {
    const idade = idadeEm(aluno.nascimento, hoje);
    if (idade != null) partes.push(`${idade} anos`);
  } else {
    const ci = categoriaIdade(aluno.nascimento, hoje), cp = aluno.peso ? categoriaPeso(aluno.peso, aluno.sexo) : null;
    if (ci) partes.push(ci.nome);
    if (cp) partes.push(cp.nome);
  }
  return partes.filter(Boolean).join(" · ");
}

export const categoriaDe = (ev, aluno, hoje) => lerDetalhe(ev, aluno.id).categoria || categoriaSugerida(aluno, hoje);

// Um grupo por faixa (adultos na ordem das faixas, depois kids pela cor), e dentro dele
// os atletas ordenados pela categoria: quem disputa a mesma categoria fica junto.
const ORDEM_ADULTO = ["branca", "azul", "roxa", "marrom", "preta"], ORDEM_KIDS = ["branca", "cinza", "amarela", "laranja", "verde"];
export function gruposCampeonato(ev, alunos, hoje) {
  const grupos = new Map();
  for (const id of ev.inscritos || []) {
    const a = alunos[id];
    if (!a) continue;
    const cor = String(a.faixa || "").split("-")[0], kids = ehKids(a);
    const chave = kids ? `k${ORDEM_KIDS.indexOf(cor)}` : `a${ORDEM_ADULTO.indexOf(cor)}`;
    if (!grupos.has(chave)) grupos.set(chave, { chave, titulo: `${kids ? "Kids · " : ""}${nomeFaixa(cor)}`, atletas: [] });
    grupos.get(chave).atletas.push({ aluno: a, categoria: categoriaDe(ev, a, hoje) });
  }
  const ordem = c => (c[0] === "a" ? 0 : 100) + Number(c.slice(1));
  return [...grupos.values()].sort((x, y) => ordem(x.chave) - ordem(y.chave)).map(({ titulo, atletas }) => ({
    titulo, atletas: atletas.sort((x, y) => x.categoria.localeCompare(y.categoria, "pt-BR") || x.aluno.nome.localeCompare(y.aluno.nome, "pt-BR"))
  }));
}

export function medalhasDoAluno(eventos, alunoId) {
  return (eventos || []).filter(ev => ev.tipo === "Campeonato" && (ev.inscritos || []).includes(alunoId))
    .map(ev => ({ eventoId: ev.id, titulo: ev.titulo, data: ev.data, ...lerDetalhe(ev, alunoId) }))
    .filter(m => ["ouro", "prata", "bronze"].includes(m.medalha))
    .map(({ eventoId, titulo, data, medalha, categoria }) => ({ eventoId, titulo, data, medalha, categoria }))
    .sort((a, b) => b.data.localeCompare(a.data));
}

export function quadroMedalhas(ev) {
  const q = { ouro: 0, prata: 0, bronze: 0 };
  for (const id of ev.inscritos || []) { const m = lerDetalhe(ev, id).medalha; if (m in q) q[m]++; }
  return q;
}

export const temMedalhas = ev => ev.tipo === "Campeonato" && Object.values(quadroMedalhas(ev)).some(n => n > 0);

// ---------- Evento pago: valor e lotes ----------
// ev.pago = true e ev.lotes = [{ valor, ate? }] em ordem; vale o primeiro lote cujo prazo ("ate") ainda não passou.
// Depois do último prazo, vale o último lote. Confraternização antiga: ev.valorPessoa vira um lote único.
const reaisTexto = v => `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function lotesDo(ev) {
  if (ev?.pago && Array.isArray(ev.lotes) && ev.lotes.length) return ev.lotes.filter(l => Number(l?.valor) > 0);
  if (!ev?.pago && Number(ev?.valorPessoa) > 0) return [{ valor: Number(ev.valorPessoa) }];
  return [];
}

export function precoAtual(ev, hoje) {
  const lotes = lotesDo(ev);
  if (!lotes.length) return null;
  const i = lotes.findIndex(l => !l.ate || hoje <= l.ate), k = i < 0 ? lotes.length - 1 : i;
  return { valor: Number(lotes[k].valor), lote: k + 1, ate: lotes[k].ate || "", total: lotes.length };
}

export function textoLote(p) {
  if (!p) return "";
  if (p.total === 1 && !p.ate) return reaisTexto(p.valor);
  return `${reaisTexto(p.valor)} · ${p.lote}º lote${p.ate ? ` até ${p.ate.slice(8)}/${p.ate.slice(5, 7)}` : ""}`;
}

export function problemaNosLotes(lotes) {
  if (!Array.isArray(lotes) || !lotes.length) return "Informe o valor do evento.";
  if (lotes.some(l => !(Number(l.valor) > 0))) return "Informe o valor de cada lote (maior que zero).";
  if (lotes.slice(0, -1).some(l => !l.ate)) return "Só o último lote pode ficar sem data final.";
  const datas = lotes.map(l => l.ate).filter(Boolean);
  if (datas.some((d, i) => i && d <= datas[i - 1])) return "As datas dos lotes precisam estar em ordem.";
  return "";
}

// O valor de quem se inscreveu fica gravado na inscrição (o lote da época); sem ele, vale o preço atual.
export function valorDoInscrito(ev, alunoId, hoje) {
  const x = lerDetalhe(ev, alunoId);
  return Number.isFinite(Number(x.valor)) && x.valor != null ? Number(x.valor) : (precoAtual(ev, hoje)?.valor || 0);
}

// Pessoas (com acompanhantes da confraternização), quantos pagaram, quanto entrou e quanto falta.
export function resumoPagamentos(ev, hoje) {
  let pessoas = 0, pagos = 0, recebido = 0, falta = 0;
  for (const id of ev.inscritos || []) {
    const x = lerDetalhe(ev, id), grupo = 1 + Math.max(0, Math.floor(Number(x.acompanhantes) || 0)), total = grupo * valorDoInscrito(ev, id, hoje);
    pessoas += grupo;
    if (x.pago) { pagos++; recebido += total; } else falta += total;
  }
  return { pessoas, pagos, recebido, falta };
}

export const resumoConfra = (ev, hoje = "") => resumoPagamentos(ev, hoje);
