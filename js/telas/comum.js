// Pedaços de tela usados em várias páginas.
import { esc, iniciais } from "../ui/util.js";
import { faixaSVG, nomeFaixa } from "../ui/faixa.js";
import { opcoesDeVencimento } from "../logica/lancamento.js";

export const DIAS_LONGOS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
export const anosTexto = n => (n == null ? "idade não informada" : `${n} anos`);
// Quem está usando o painel (vitrine sem login: o nome fica em Configurações).
export function boasVindas(d) {
  const u = d.config?.usuario || { nome: "Leandro", sexo: "M" };
  return `${u.sexo === "F" ? "Bem-vinda" : "Bem-vindo"}, ${(u.nome || "").trim() || "visitante"}`;
}

export const DIAS_CURTOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

// Nome da academia de quem entrou, no alto de cada tela do painel (o app.js atualiza a cada desenho).
let academiaDoCabecalho = "BJJ Core";
export const definirAcademiaDoCabecalho = nome => { academiaDoCabecalho = String(nome || "").trim() || "BJJ Core"; };

export function cabecalho(titulo, sub = "", acoes = "", sobre = null) {
  return `<div class="cab"><div><span class="k${sobre == null ? "" : " boas"}">${esc(sobre ?? academiaDoCabecalho)}</span><h1>${esc(titulo)}</h1>${sub ? `<p>${sub}</p>` : ""}</div>` +
    (acoes ? `<div class="acoes-cab">${acoes}</div>` : "") + `</div>`;
}

export function etiquetaPrograma(p) {
  const tag = x => `<span class="tag ${x.toLowerCase()}">${x}</span>`;
  if (p === "GB1+GB2") return `<span class="tags">${tag("GB1")}${tag("GB2")}</span>`;
  if (p === "Kids") return `<span class="tag kids">Kids</span>`;
  return p === "GB1" || p === "GB2" ? tag(p) : `<span class="tag">${esc(p || "—")}</span>`;
}

// Aluno real é o normal e não leva etiqueta; só o de exemplo leva uma marca discreta
// (some de vez depois de "Apagar dados de exemplo").
export const marcaAluno = aluno => (aluno?.exemplo ? '<span class="etq-exemplo" title="Dado de exemplo">exemplo</span>' : "");

export function pessoa(aluno, sub = "") {
  return `<div class="pessoa"><span class="av">${esc(iniciais(aluno.nome))}</span><div style="min-width:0"><b>${esc(aluno.nome)}</b>${marcaAluno(aluno)}` +
    `${sub ? `<small>${sub}</small>` : ""}</div></div>`;
}

export const faixaCelula = a => `<div class="faixa-cell">${faixaSVG(a.faixa, a.graus, { mini: true, kids: a.categoria ? a.categoria === "kids" : undefined })}<span>${nomeFaixa(a.faixa)}${a.graus ? ` · ${a.graus}º` : ""}</span></div>`;

export const nomeProfessor = (dados, id) => dados.professores.find(p => p.id === id)?.nome || "—";

export const porId = lista => Object.fromEntries(lista.map(x => [x.id, x]));

export const PILL_STATUS = {
  pago: '<span class="pill ok">Pago</span>',
  pendente: '<span class="pill alerta">Pendente</span>',
  atrasado: '<span class="pill ruim">Atrasado</span>',
  ativo: '<span class="pill ok">Ativo</span>',
  trancado: '<span class="pill">Trancado</span>',
  inadimplente: '<span class="pill ruim">Inadimplente</span>'
};

// Abas Adultos | Kids: a escolha fica lembrada ao trocar de tela.
let categoriaAtual = "adulto";
export const aba = () => categoriaAtual;
export const definirAba = c => { categoriaAtual = c === "kids" ? "kids" : "adulto"; };
export const daAba = a => (a.categoria || "adulto") === categoriaAtual;

export function abasCategoria(d) {
  const n = c => d.alunos.filter(a => (a.categoria || "adulto") === c && a.status === "ativo").length;
  return `<div class="abas" role="tablist">${[["adulto", "Adultos"], ["kids", "Kids"]].map(([c, nome]) =>
    `<button role="tab" aria-selected="${c === categoriaAtual}" class="${c === categoriaAtual ? "on" : ""}" data-cat="${c}">${nome} <span>${n(c)}</span></button>`).join("")}</div>`;
}

export function ligarAbas(el, ctx, antes) {
  el.querySelectorAll("[data-cat]").forEach(b => b.onclick = () => {
    if (b.dataset.cat === categoriaAtual) return;
    categoriaAtual = b.dataset.cat; antes?.(); ctx.redesenhar();
  });
}

// Estrelas de 0 a 5 (aceita meia: 3,5 → ★★★½☆ em visual simplificado).
export function estrelas(n) {
  const v = Math.max(0, Math.min(5, Math.round(Number(n) || 0)));
  return `<span class="estrelas" role="img" aria-label="${String(Number(n) || 0).replace(".", ",")} de 5">${"★".repeat(v)}<i>${"★".repeat(5 - v)}</i></span>`;
}

// Dia de vencimento em botões (5, 10, 25 e o dia antigo do aluno, se for outro). O valor vai num campo escondido.
export const chipsVencimento = (id, nome, atual) => `<div class="chips" data-venc="${id}">${opcoesDeVencimento(atual).map(n => `<button type="button" class="chip${n === Number(atual) ? " on" : ""}" data-dia="${n}">Dia ${n}</button>`).join("")}</div>`
  + `<input type="hidden" id="${id}"${nome ? ` name="${nome}"` : ""} min="1" max="28" value="${Number(atual) || ""}">`;
export function ligarChipsVencimento(el, id) {
  const caixa = el.querySelector(`[data-venc="${id}"]`), campo = el.querySelector(`#${id}`);
  caixa?.querySelectorAll("[data-dia]").forEach(b => b.onclick = () => {
    campo.value = b.dataset.dia;
    caixa.querySelectorAll("[data-dia]").forEach(x => x.classList.toggle("on", x === b));
  });
}
