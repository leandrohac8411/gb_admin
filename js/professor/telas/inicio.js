// Início do professor: um resumo do dia que cabe na tela. No topo as aulas — a próxima em vermelho, com
// Iniciar/Abrir aula, e as outras do dia em linha. Embaixo, cartões quadrados: a semana, as avaliações, as
// pendências e as aulas em aberto (as duas últimas abrem numa folha). O conteúdo técnico fica na tela da aula.
import { paraAvaliarSemana } from "../../logica/avaliacao-professor.js";
import { esc, saudacao, dataCurta, horaTexto, abrirFolha } from "../../aluno/ui/util.js";
import { programaTexto, pegarAula, agoraHHMM, tituloDaAula } from "./comum.js";
import { resumoDoInicio, naHoraDaAula } from "../../logica/portal-professor.js";
import { hojeISO, diasEntre } from "../../logica/datas.js";

const link = a => `#aula/${encodeURIComponent(a.turmaId)}/${a.data}`;
const nota = n => String(n).replace(".", ",");
const fimDa = a => { const [h, m] = String(a.horario).split(":").map(Number), t = h * 60 + (m || 0) + (Number(a.turma?.duracaoMin) || 60); return `${String(Math.floor(t / 60) % 24).padStart(2, "0")}h${String(t % 60).padStart(2, "0")}`; };
const ICONE = {
  semana: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  avaliar: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
  pendencias: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5M12 16h.01"/>',
  abertas: '<path d="M8 11V6a1.5 1.5 0 013 0v4M11 10V4.5a1.5 1.5 0 013 0V10M14 10V6a1.5 1.5 0 013 0v7a6 6 0 01-6 6h-.5a6 6 0 01-5.2-3L3.8 13a1.5 1.5 0 012.6-1.5L8 14"/>'
};
const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONE[k]}</svg>`;

// A próxima aula: o cartão vermelho grande, com o quando (agora, hoje, amanhã, em N dias) e o botão.
export function heroDaProxima(e, a, { hoje, agora }) {
  const naHora = naHoraDaAula(a, hoje, agora), dias = diasEntre(hoje, a.data);
  const quando = naHora ? "Aula sua · agora" : dias === 0 ? "Aula sua · hoje" : dias === 1 ? "Amanhã" : `${dataCurta(a.data)} · em ${dias} dias`;
  return `<section class="prog pp-hoje-hero">
      <div class="pp-hero-topo"><small>${esc(quando)}</small><span class="pp-prog">${esc(programaTexto(a.programa))}</span></div>
      <a class="pp-hoje-meio" href="${link(a)}"><b class="pp-hero-hora">${horaTexto(a.horario)}</b>
        <span class="pp-hero-sub">${esc(tituloDaAula(e, a))} · até ${fimDa(a)}</span></a>
      <a class="pp-iniciar" href="${link(a)}">${naHora ? "Iniciar aula" : "Abrir aula"}</a>
    </section>`;
}

export default {
  menu: "inicio",
  vivo: true,
  montar(el, _p, ctx) {
    const e = ctx.estado, hoje = hojeISO(), agora = agoraHHMM();
    const r = resumoDoInicio(e, hoje, agora), prox = r.proxima;
    const abertas = e.abertas.slice(0, 12);
    const pendentes = [
      ...r.pendencias.map(p => `<a class="pp-linha" href="${link(p.aula)}"><div><b>Presença não lançada</b><small>${esc(dataCurta(p.aula.data))} · ${horaTexto(p.aula.horario)} · ${esc(programaTexto(p.aula.programa))}</small></div><span class="pp-seta">›</span></a>`),
      ...r.avaliacoes.map(x => `<a class="pp-linha" href="${link(x.aula)}"><div><b>Como a turma saiu</b><small>${esc(dataCurta(x.aula.data))} · ${x.respostas} ${x.respostas === 1 ? "avaliação" : "avaliações"}${x.media != null ? ` · nota ${nota(x.media)}` : ""}</small></div><span class="pp-seta">›</span></a>`)
    ];
    const treinaram = paraAvaliarSemana(e, hoje).length;
    // As outras aulas de hoje (a próxima já está no cartão vermelho): uma linha cada, "aula dada" se já passou.
    const outras = prox && r.hoje.some(x => x.aula.id === prox.id) ? r.hoje.filter(x => x.aula.id !== prox.id) : [];
    const quadro = (q, icone, numero, texto, rotulo, extra = "") => `<button class="pp-quadro${extra}" data-q="${q}">
        <span class="pp-q-ic">${svg(icone)}</span><span class="pp-q-num">${numero}</span><span class="pp-q-txt">${texto}</span><small>${rotulo}</small></button>`;
    el.innerHTML = `
      <header class="pp-topo"><div class="logo pp-logo" role="img" aria-label="Academia"></div>
        <div><small class="muted">${esc(saudacao())}</small><h2>${esc((e.eu.nome || "").split(" ")[0] || "Professor")}</h2></div></header>
      <h3 class="pp-sec">${r.hoje.length ? `Suas aulas de hoje · ${esc(dataCurta(hoje))}` : "Sua próxima aula"}</h3>
      ${prox ? heroDaProxima(e, prox, { hoje, agora }) : '<section class="card"><p class="muted" style="margin:0">Nenhuma aula sua nos próximos 28 dias.</p></section>'}
      ${outras.map(({ aula: a, passou }) => `<a class="pp-hoje-linha${passou ? " passou" : ""}" href="${link(a)}">
          <div><b>${horaTexto(a.horario)} · ${esc(programaTexto(a.programa))}</b><small>${esc(tituloDaAula(e, a))} · ${passou ? "aula dada" : `até ${fimDa(a)}`}</small></div><span class="pp-seta">›</span></a>`).join("")}
      <div class="pp-quadros">
        ${quadro("semana", "semana", `${r.semana.dadas}<em> de ${r.semana.total}</em>`, r.semana.total === 1 ? "aula dada na semana" : "aulas dadas na semana", "Esta semana")}
        ${quadro("avaliar", "avaliar", treinaram, treinaram === 1 ? "aluno treinou com você na semana" : "alunos treinaram com você na semana", "Avaliações")}
        ${quadro("pendencias", "pendencias", pendentes.length, pendentes.length ? (pendentes.length === 1 ? "coisa para resolver" : "coisas para resolver") : "Tudo em dia", "Pendências", pendentes.length ? " alerta" : "")}
        ${quadro("abertas", "abertas", abertas.length, abertas.length === 1 ? "aula em aberto para pegar" : "aulas em aberto para pegar", "Em aberto")}
      </div>
      <a class="pp-livre pp-livre-escuro" href="#cronometro"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/></svg><span><b>Cronômetro livre</b><small>Para usar fora do horário de aula</small></span><i>›</i></a>`;
    // A barrinha da semana dentro do cartão.
    const $sem = el.querySelector('[data-q="semana"]');
    $sem.insertAdjacentHTML("beforeend", `<span class="pp-q-barra"><i style="width:${r.semana.total ? Math.round(r.semana.dadas / r.semana.total * 100) : 0}%"></i></span>`);
    $sem.onclick = () => ctx.irPara("agenda");
    el.querySelector('[data-q="avaliar"]').onclick = () => ctx.irPara("avaliar", "semana");
    el.querySelector('[data-q="pendencias"]').onclick = () => abrirFolha((f, fechar) => {
      f.innerHTML = `<h3>Pendências</h3>${pendentes.length ? `<div class="pp-lista">${pendentes.join("")}</div>` : '<p class="muted">Tudo em dia.</p>'}`;
      f.querySelectorAll("a").forEach(x => x.addEventListener("click", fechar));
    });
    el.querySelector('[data-q="abertas"]').onclick = () => abrirFolha((f, fechar) => {
      f.innerHTML = `<h3>Aulas em aberto</h3>${abertas.length ? `<div class="pp-lista">${abertas.map((a, i) => `<div class="pp-linha"><div><b>${esc(dataCurta(a.data))} · ${horaTexto(a.horario)}</b><small>${esc(programaTexto(a.programa))}</small></div>
        <button class="btn peq" data-pegar="${i}">Pegar</button></div>`).join("")}</div>` : '<p class="muted">Nenhuma aula em aberto agora.</p>'}`;
      f.querySelectorAll("[data-pegar]").forEach(b => b.onclick = () => { fechar(); pegarAula(ctx, abertas[Number(b.dataset.pegar)]); });
    });
  }
};
