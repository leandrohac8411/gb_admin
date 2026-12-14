import { hojeISO, deISO, diasNoMes, diaSemana } from "../logica/datas.js";
import { progressoSemana, progressoMes, diasTreinados, ordenarAulas } from "../logica/metas.js";
import { CATEGORIAS, notasPorCategoria, precisaMelhorar, indoBem } from "../logica/meujogo.js";
import { meiaLuaSVG, radarSVG } from "../ui/graficos.js";
import { faixaSVG, NOMES, corDaFaixa } from "../ui/faixa.js";
import { esc, dataLonga, nomeMes } from "../ui/util.js";
import { evolucaoPosicoes } from "../../logica/avaliacao-professor.js";
import { CRITERIOS, NOMES_CRITERIOS } from "../../logica/familia.js";

let aba = "historico";
let mesVisto = null; // { ano, mes }

const pct = f => Math.round(f * 100);

function numeroNaData(aulas, iso) {
  return ordenarAulas(aulas).filter(a => a.data <= iso).length;
}

function historico(e, hoje) {
  const p = e.perfil;
  const sem = progressoSemana(e.aulas, hoje, p.metaSemanal), mes = progressoMes(e.aulas, hoje, p.metaSemanal);
  const graus = [...(p.graus || [])].sort((a, b) => b.numero - a.numero);
  const n = graus.length;
  // No portal, faixa e graus vêm do GB Admin: só o último grau tem data (a da última graduação).
  const cor = corDaFaixa(p.faixa?.cor), kids = p.kids, max = p.grausMax || 4;
  const desde = p.faixa?.desde || hoje.slice(0, 7);
  const [ay, am] = desde.split("-").map(Number);
  return `
    <div class="gauges">
      <div class="gauge">${meiaLuaSVG(sem.fracao)}<b>${pct(sem.fracao)}%</b><small>${sem.feitas} de ${sem.meta}<br>esta semana</small></div>
      <div class="gauge">${meiaLuaSVG(mes.fracao)}<b>${pct(mes.fracao)}%</b><small>${mes.feitas} de ${mes.meta}<br>este mês</small></div>
    </div>
    ${tabs()}
    <div class="tl">
      ${n < max ? `<div class="ev fut"><h4>${n + 1}º grau <span>a critério do professor</span></h4>${faixaSVG(n + 1, { apagada: true, cor, kids })}</div>` : ""}
      ${graus.map(g => `<div class="ev"><h4>${g.numero}º grau${g.data ? ` <span>${dataLonga(g.data)}</span>` : ""}</h4>${faixaSVG(g.numero, { cor, kids })}
        ${g.data ? `<p>Aula ${numeroNaData(e.aulas, g.data)}${g.professor ? " · " + esc(g.professor) : ""}</p>` : ""}</div>`).join("")}
      <div class="ev"><h4>Graduação faixa ${NOMES[cor]}${p.faixa?.desde ? ` <span>${nomeMes(am).slice(0, 3)}/${ay}</span>` : ""}</h4>${faixaSVG(0, { cor, kids })}<p>Graus e faixa registrados pela academia</p></div>
    </div>`;
}

function frequencia(e, hoje) {
  const { ano, mes } = mesVisto;
  const marcados = diasTreinados(e.aulas, ano, mes);
  const primeiro = `${ano}-${String(mes).padStart(2, "0")}-01`;
  const vazios = diaSemana(primeiro);
  const total = diasNoMes(ano, mes);
  const h = deISO(hoje);
  const dias = Array.from({ length: total }, (_, i) => i + 1).map(d =>
    `<span class="${marcados.has(d) ? "t" : ""} ${h.ano === ano && h.mes === mes && h.dia === d ? "hoje" : ""}">${d}</span>`).join("");
  return `${tabs()}
    <div class="card" style="display:flex;flex-direction:column;gap:10px">
      <div class="calnav"><button data-m="-1" aria-label="Mês anterior">‹</button><span>${nomeMes(mes)[0].toUpperCase() + nomeMes(mes).slice(1)} ${ano}</span><button data-m="1" aria-label="Próximo mês">›</button></div>
      <div class="cal">${["D", "S", "T", "Q", "Q", "S", "S"].map(x => `<span class="h">${x}</span>`).join("")}${"<span></span>".repeat(vazios)}${dias}</div>
      <p class="muted" style="margin:0;font-size:12px">${marcados.size} ${marcados.size === 1 ? "dia treinado" : "dias treinados"} neste mês</p>
    </div>`;
}

function meuJogo(e) {
  const notas = notasPorCategoria(e.aulas);
  const tem = Object.values(notas).some(n => n.nota !== null);
  const pm = precisaMelhorar(e.aulas), ib = indoBem(e.aulas);
  const item = x => `<div class="nr"><b>${esc(x.titulo)} <em class="nr-pct">${x.nota}%</em></b><span class="bar"><i style="width:${x.nota}%"></i></span><small>${esc(x.motivo)}</small></div>`;
  return `${tabs()}
    ${tem ? `<div class="card radar">${radarSVG(CATEGORIAS.map(c => ({ rotulo: c, nota: notas[c].nota })))}</div>
      <p class="muted jogo-legenda">Aproveitamento por posição nas últimas ${Math.min(20, e.aulas.length)} aulas: <b>centro = não sai</b>, <b>borda = sai sempre</b>.
        Conta como saíram as técnicas na aula e onde você sofreu no rola. <span class="cinza">Cinza</span> = ainda sem registro.</p>
      ${pm.length ? `<div class="need"><div class="k" style="color:var(--red)">Precisa melhorar</div>${pm.map(item).join("")}</div>` : ""}
      ${ib.length ? `<div class="need good"><div class="k" style="color:var(--good)">Indo bem</div>${ib.map(item).join("")}</div>` : ""}
      ${!pm.length && !ib.length ? '<p class="vazio">Ainda poucos registros. Cada técnica precisa aparecer em pelo menos 2 aulas.</p>' : ""}`
    : '<p class="vazio">Faça check-ins marcando como saiu cada técnica para ver seu jogo aqui.</p>'}`;
}

// Avaliação do professor: a mais recente em destaque e a nota de cada posição, com a seta de subiu ou caiu.
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const est = n => `<span class="av-est" aria-label="${n} de 5">${"★".repeat(n)}<i>${"★".repeat(5 - n)}</i></span>`;
const seta = x => x.antes == null || x.antes === x.nota ? "" : x.nota > x.antes ? '<em class="av-sobe" aria-label="subiu">▲</em>' : '<em class="av-cai" aria-label="caiu">▼</em>';
const quando = v => v.tipo === "mes" ? `${MESES[Number(v.periodo.slice(5, 7)) - 1]} de ${v.periodo.slice(0, 4)}` : `semana de ${v.periodo.slice(8)}/${v.periodo.slice(5, 7)}`;
function professor(e) {
  const kids = !!e.perfil?.kids, tipo = kids ? "mes" : "semana";
  const todas = (e.avaliacoesProfessor || []).filter(v => v.tipo === tipo).sort((a, b) => b.periodo.localeCompare(a.periodo));
  if (!todas.length) return `${tabs()}<p class="vazio">${kids ? "O professor avalia uma vez por mês: comportamento no tatame e o treino." : "Quando o professor avaliar a sua semana, aparece aqui."}</p>`;
  const v = todas[0], pos = evolucaoPosicoes(todas);
  const frase = (t, rot) => t ? `<p class="av-frase">${rot ? `<small>${rot}</small>` : ""}${esc(t)}</p>` : "";
  return `${tabs()}
    <div class="card av-ultima"><div class="k">Avaliação de ${esc(quando(v))}</div>${v.professorNome ? `<small class="muted">Professor ${esc(v.professorNome.split(" ")[0])}</small>` : ""}
      ${kids ? `<div class="av-sec">Comportamento no tatame</div>
        ${CRITERIOS.filter(c => v.comportamento?.[c]).map(c => `<div class="av-l"><span>${NOMES_CRITERIOS[c]}</span>${est(v.comportamento[c])}</div>`).join("")}
        ${frase(v.comentarioComportamento)}<div class="av-sec">Treino</div>` : ""}
      ${frase(v.comentario)}</div>
    ${pos.length ? `<div class="card"><div class="k">${kids ? "Treino por posição" : "Suas posições"}</div>
      ${pos.map(x => `<div class="av-l"><span>${esc(x.nome)}${seta(x)}</span>${est(x.nota)}</div>`).join("")}
      <small class="muted">A nota mais recente de cada posição; a seta compara com a avaliação anterior.</small></div>` : ""}
    ${todas.length > 1 ? `<div class="card"><div class="k">Antes</div>${todas.slice(1, 6).map(x => `<div class="av-antes"><small>${esc(quando(x))}</small>${esc(x.comentario || x.comentarioComportamento || "Só estrelas")}</div>`).join("")}</div>` : ""}`;
}

function tabs() {
  return `<div class="tabs" role="tablist">${[["historico", "Histórico"], ["frequencia", "Frequência"], ["jogo", "Meu jogo"], ["professor", "Professor"]]
    .map(([v, t]) => `<button role="tab" aria-selected="${aba === v}" class="${aba === v ? "on" : ""}" data-aba="${v}">${t}</button>`).join("")}</div>`;
}

export default {
  menu: "evolucao",
  vivo: true,
  montar(el, params, ctx) {
    const e = ctx.estado, hoje = hojeISO();
    if (params[0] && ["historico", "frequencia", "jogo", "professor"].includes(params[0])) aba = params[0];
    if (!mesVisto) { const h = deISO(hoje); mesVisto = { ano: h.ano, mes: h.mes }; }
    const corpo = aba === "historico" ? historico(e, hoje) : aba === "frequencia" ? frequencia(e, hoje) : aba === "professor" ? professor(e) : meuJogo(e);
    el.innerHTML = `<div class="ttl ttl-alto">${aba === "jogo" ? "Meu jogo" : "Evolução"}</div>${corpo}`;
    el.querySelectorAll("[data-aba]").forEach(b => b.onclick = () => { aba = b.dataset.aba; this.montar(el, [], ctx); });
    el.querySelectorAll("[data-m]").forEach(b => b.onclick = () => {
      let { ano, mes } = mesVisto; mes += Number(b.dataset.m);
      if (mes < 1) { mes = 12; ano--; } if (mes > 12) { mes = 1; ano++; }
      mesVisto = { ano, mes }; this.montar(el, [], ctx);
    });
  }
};
