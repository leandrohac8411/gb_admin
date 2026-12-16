import { hojeISO } from "../logica/datas.js";
import { aulaPrevista, semanaDoCiclo } from "../logica/ciclo.js";
import { progressoRoxa, progressoSemana, progressoMes, horasTatame } from "../logica/metas.js";
import { faixaSVG, NOMES, corDaFaixa, proximaFaixa, miniFaixa } from "../ui/faixa.js";
import { anelSVG } from "../ui/graficos.js";
import { esc, temaCurto, saudacao, iniciais, horaTexto, numero, fotoSegura, dataLonga } from "../ui/util.js";
import { turmasDoDia, conteudoPrevisto, pintarFoto, minutosAgora, minutosDe } from "./comum.js";
import { resumoBotaoEventos } from "../../logica/portal-eventos.js";
import { avisoDoInicio } from "../../logica/portal-financeiro.js";
import { atrasadas, mesesDoAtraso } from "../../logica/financeiro.js";
import { ctx, trocarPerfil } from "../app.js";
import { listaDePerfis } from "../logica/perfis.js";

const CAL = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M7.5 14h3M13.5 14h3M7.5 17.5h3"/></svg>';
const KIMONO = '<svg class="kimono" viewBox="0 0 64 48" aria-hidden="true"><path d="M24 5h16l4 2 14 9-6 11-6-3v19H18V24l-6 3-6-11 14-9z"/><path d="m24 5 8 13 8-13M32 18v25"/><path d="M26 6.5 32 18l-8 10M38 6.5 32 18"/><path d="M18 30h28"/><path d="m29 30-3 8M35 30l3 8"/><path d="M14 18.5 18 24M50 18.5 46 24"/></svg>';
const TROFEU = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4"/><path d="M12 13v4M9 20h6M10 17h4"/></svg>';
const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const dataExtenso = iso => { const [a, m, d] = iso.split("-").map(Number); return `${DIAS[new Date(Date.UTC(a, m - 1, d)).getUTCDay()]}, ${d} de ${MESES[m - 1]}`; };

// Família: com mais de um perfil no login, tocar na foto abre logo abaixo dela os outros perfis.
function ligarMenuPerfis(el) {
  const perfis = listaDePerfis(ctx.acesso), foto = el.querySelector("#foto");
  if (!foto || perfis.length < 2) return;
  const hrow = foto.closest(".hrow");
  foto.setAttribute("aria-haspopup", "menu");
  foto.setAttribute("aria-expanded", "false");
  const fechar = () => { hrow.querySelector(".menu-perfis")?.remove(); hrow.closest(".topo-ini")?.classList.remove("menu-aberto"); foto.setAttribute("aria-expanded", "false"); document.removeEventListener("click", fora, true); document.removeEventListener("keydown", tecla); };
  const fora = ev => { if (!ev.target.closest(".menu-perfis") && ev.target !== foto && !foto.contains(ev.target)) fechar(); };
  const tecla = ev => { if (ev.key === "Escape") fechar(); };
  foto.addEventListener("click", ev => {
    ev.preventDefault();
    if (hrow.querySelector(".menu-perfis")) return fechar();
    const m = document.createElement("div");
    m.className = "menu-perfis"; m.setAttribute("role", "menu");
    m.innerHTML = perfis.map(p => `<button type="button" role="menuitem" data-perfil="${esc(p.id)}"${p.id === ctx.perfilAtual ? ' class="atual" aria-current="true"' : ""}>
        <span class="mp-ini">${esc(iniciais(p.nome))}</span><span class="mp-nome">${esc(String(p.nome).split(" ")[0])}${p.kids ? " <small>Kids</small>" : ""}</span>${p.id === ctx.perfilAtual ? '<span class="mp-ok">✓</span>' : ""}</button>`).join("")
      + '<a role="menuitem" class="mp-ver" href="#perfil">Ver perfil</a>';
    m.querySelectorAll("[data-perfil]").forEach(b => b.onclick = () => { fechar(); trocarPerfil(b.dataset.perfil); });
    m.querySelector(".mp-ver").onclick = fechar;
    hrow.append(m);
    hrow.closest(".topo-ini")?.classList.add("menu-aberto");
    foto.setAttribute("aria-expanded", "true");
    setTimeout(() => { document.addEventListener("click", fora, true); document.addEventListener("keydown", tecla); });
  });
}

export default {
  menu: "inicio",
  vivo: true,
  montar(el, _p, { estado: e }) {
    const hoje = hojeISO();
    const perfil = e.perfil;
    const graus = perfil.graus?.length || 0;
    // Anel: aulas desde que pegou a faixa atual, até a meta da academia (regra de graduação do GB Admin).
    const naFaixa = e.aulas.filter(a => !perfil.desdeFaixa || a.data >= perfil.desdeFaixa);
    const roxa = progressoRoxa(naFaixa, perfil.metaAulasRoxa || naFaixa.length || 1);
    const cor = corDaFaixa(perfil.faixa?.cor), prox = proximaFaixa(cor, perfil.kids), kids = perfil.kids;
    // Troca de faixa prevista pela regra da academia (tempo da faixa), calculada no GB Admin.
    const troca = perfil.proximoPasso?.trocaFaixa;
    const sem = progressoSemana(e.aulas, hoje, perfil.metaSemanal);
    const mes = progressoMes(e.aulas, hoje, perfil.metaSemanal);
    const horas = horasTatame(e.aulas);
    const agora = minutosAgora();
    const turmas = turmasDoDia(e.grade, hoje);
    const semGB1 = semanaDoCiclo(hoje, e.ancoras, "GB1");
    let proxMarcada = false;
    // Mensalidade atrasada ou vencendo em até 5 dias: um toque abre Pagamentos › A pagar.
    const pag = avisoDoInicio(e.financeiro, hoje), avisou = pag && ((e.avisosPagamento || []).includes(pag.mensalidade.id) || pag.mensalidade.avisado);
    const reais = v => `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    // Em atraso: todas as vencidas, com os meses e o total (some só quando ele avisou que pagou todas).
    const maiuscula = t => t.charAt(0).toUpperCase() + t.slice(1);
    const atr = atrasadas(e.financeiro?.aPagar, hoje), avisadas = new Set([...(e.avisosPagamento || []), ...atr.itens.filter(m => m.avisado).map(m => m.id)]);
    const avisoPag = pag?.tipo === "atrasado" ? (atr.itens.every(m => avisadas.has(m.id)) ? "" : `<a class="aviso-pag atrasado" href="#pagamentos/aPagar"><b>${atr.qtd === 1 ? "Mensalidade em atraso" : `${atr.qtd} mensalidades em atraso`}</b>
      <span>${atr.qtd === 1 ? `${maiuscula(mesesDoAtraso(atr))} · venceu ${dataLonga(atr.itens[0].vencimento)} · ${reais(atr.total)}` : `${maiuscula(mesesDoAtraso(atr))} · total ${reais(atr.total)}`}</span><i aria-hidden="true">›</i></a>`)
      : pag && !avisou ? `<a class="aviso-pag ${pag.tipo}" href="#pagamentos/aPagar"><b>Mensalidade vencendo</b>
      <span>vence ${dataLonga(pag.mensalidade.vencimento)} · ${reais(pag.mensalidade.valor)}</span><i aria-hidden="true">›</i></a>` : "";

    const linhas = turmas.map(t => {
      const feito = e.aulas.find(a => a.turmaId === t.id && a.data === hoje);
      const passou = minutosDe(t.horario) + (Number(t.duracaoMin) || 60) < agora;
      const prev = aulaPrevista(hoje, t, e.ancoras);
      const cont = conteudoPrevisto(e.curriculo, prev);
      const mista = prev.programa === "GB1+GB2";
      const temaDe = p => { const c = conteudoPrevisto(e.curriculo, aulaPrevista(hoje, { ...t, programa: p }, e.ancoras)); return c ? temaCurto(c.tema) : "tema a registrar"; };
      let sub = mista ? `GB1: ${temaDe("GB1")} · GB2: ${temaDe("GB2")}` :
        prev.programa === "a definir" ? "GB1 ou GB2?" :
        cont ? temaCurto(cont.tema) : `Semana ${prev.semana ?? "?"} · tema a registrar`;
      const prog = mista ? "GB1 + GB2" : prev.programa === "a definir" ? "Turma" : prev.programa;
      const quem = e.professorDaAula(t.id, hoje), extra = e.assuntoDaAula(t.id, hoje), prof = quem ? ` · ${esc(quem)}` : "";
      let cls = "row", acao = "Check-in", destino = `#checkin/${t.id}/${hoje}`;
      if (feito) { cls += " feito"; acao = "Feito ✓"; destino = `#aula/${feito.id}`; }
      // Passou o horário do check-in (1 h depois do fim): dá para ver a aula, mas não fazer check-in.
      else if (minutosDe(t.horario) + (Number(t.duracaoMin) || 60) + 60 < agora) { cls += " past"; acao = "Ver aula"; destino = `#turma/${t.id}/${hoje}`; }
      else if (passou) { cls += " next"; acao = "Check-in"; proxMarcada = true; }
      else if (!proxMarcada) { cls += " next"; proxMarcada = true; }
      return `<a class="${cls}" href="${destino}" style="text-decoration:none;color:inherit">
        <span class="t">${esc(horaTexto(t.horario))}</span>
        <span class="d">${esc(prog)}${prof}<small>${esc(sub)}</small>${extra ? `<span class="extra"><b>Extra</b> ${esc(extra)}</span>` : ""}</span>
        <span class="go">${acao}</span></a>`;
    }).join("");

    el.innerHTML = `
      <header class="topo-ini">
        <div class="hrow">
          <div class="logo" role="img" aria-label="${esc(e.academia?.nome || "BJJ Core")}"></div>
          <div class="who"><small>${saudacao()}</small><b>${esc(String(perfil.nome || "").split(" ")[0])}${e.perfilKids ? ' <span class="tag-kids">Kids</span>' : ""}</b></div>
          <a href="#perfil" class="foto" id="foto" aria-label="Perfil"${fotoSegura(perfil.foto) ? ` style="background-image:url(${fotoSegura(perfil.foto)});background-size:cover;background-position:center"` : ""}>${fotoSegura(perfil.foto) ? "" : `<span class="ini">${esc(iniciais(perfil.nome))}</span>`}</a>
        </div>
      </header>
      <div class="beltwrap">${faixaSVG(graus, { cor, kids })}<div class="lbl"><span>Faixa ${NOMES[cor]}</span><span>${graus} de ${perfil.grausMax || 4} graus</span></div></div>
      <div class="prog">
        <div class="ptop">
          <div class="ring">${anelSVG(roxa.fracao)}<b>${roxa.feitas}<small>de ${roxa.meta}</small></b></div>
          <div><h3>Aulas na faixa</h3>
            <div class="journey" aria-label="${prox ? `Da ${NOMES[cor]} para a ${NOMES[prox]}` : `Faixa ${NOMES[cor]}`}">${miniFaixa(cor, kids)}<span class="jt"><span style="width:${(roxa.fracao * 100).toFixed(1)}%"></span></span>${miniFaixa(prox || cor, kids)}</div></div>
        </div>
        <div class="stats">
          <div><b>${sem.feitas}/${sem.meta}</b><small>Semana</small></div>
          <div><b>${mes.feitas}/${mes.meta}</b><small>Mês</small></div>
          <div><b>${numero(horas)}h</b><small>Tatame</small></div>
        </div>
        ${troca && prox ? `<p class="troca-faixa">Faixa ${NOMES[prox]} prevista para <b>${dataLonga(troca.data)}</b>${troca.dias ? ` · em ~${troca.dias} dias` : ""}</p>` : ""}
      </div>
      ${avisoPag}
      ${(r => `<a class="btn-eventos" href="#eventos"><span class="be-ic">${TROFEU}</span><b>Eventos</b>
        ${r.abertos ? `<span class="be-selo" aria-label="${r.abertos} evento${r.abertos === 1 ? "" : "s"} com inscrição aberta">${r.abertos}</span>` : r.inscrito ? '<span class="be-ok">Inscrito ✓</span>' : ""}<span class="be-seta" aria-hidden="true">›</span></a>`)(resumoBotaoEventos(e.eventos || []))}
      <section class="card-grade">
        <div class="cg-cab"><span class="cg-ic">${CAL}</span><div class="cg-tit"><b>Grade de hoje</b><small>${dataExtenso(hoje)}</small></div>${semGB1 ? `<span class="selo-sem">${CAL}Semana ${semGB1}</span>` : ""}</div>
        ${linhas ? `<div class="cls">${linhas}</div>` : `<div class="cg-vazio">${KIMONO}<p><b>Sem treino hoje.</b>Bom descanso!</p></div>`}
      </section>`;
    ligarMenuPerfis(el);
  }
};
