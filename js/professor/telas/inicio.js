// Início do professor: a próxima aula dele (tema da grade, assunto, foto) e as aulas em aberto que ele pode pegar.
import { esc, saudacao, dataCurta, horaTexto } from "../../aluno/ui/util.js";
import { cabAula, temasHTML, programaTexto, pegarAula } from "./comum.js";

export default {
  menu: "inicio",
  vivo: true,
  montar(el, _p, ctx) {
    const e = ctx.estado;
    const prox = e.aulaDeHoje || e.minhasAulas[0] || null;
    const assunto = prox ? e.assunto(prox.id) : "";
    const abertas = e.abertas.slice(0, 12);
    el.innerHTML = `
      <header class="pp-topo"><div class="logo pp-logo" role="img" aria-label="Academia"></div>
        <div><small class="muted">${esc(saudacao())}</small><h2>${esc((e.eu.nome || "").split(" ")[0] || "Professor")}</h2></div></header>
      <section class="card pp-prox">
        <small class="pp-rot">${e.aulaDeHoje ? "Sua aula de hoje" : "Sua próxima aula"}</small>
        ${prox ? `${cabAula(prox)}${temasHTML(e, prox)}
          ${assunto ? `<p class="pp-assunto"><b>Assunto extra:</b> ${esc(assunto)}</p>` : ""}
          <a class="btn" href="#aula/${encodeURIComponent(prox.turmaId)}/${prox.data}">Foto da aula</a>`
        : '<p class="muted" style="margin:0">Nenhuma aula sua nos próximos 28 dias.</p>'}
      </section>
      <h3 class="pp-sec">Aulas em aberto que você pode pegar</h3>
      ${abertas.length ? `<div class="pp-lista">${abertas.map((a, i) => `<div class="pp-linha"><div><b>${esc(dataCurta(a.data))} · ${horaTexto(a.horario)}</b><small>${esc(programaTexto(a.programa))}</small></div>
        <button class="btn peq" data-pegar="${i}">Pegar</button></div>`).join("")}</div>`
      : '<p class="muted pp-vazio">Nenhuma aula em aberto agora.</p>'}`;
    el.querySelectorAll("[data-pegar]").forEach(b => b.onclick = () => pegarAula(ctx, abertas[Number(b.dataset.pegar)]));
  }
};
