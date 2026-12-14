// Início do professor: um resumo do dia. A aula que vem (com Abrir aula e Cronômetro), as outras aulas de hoje,
// a semana em números, o que falta resolver (aula sem presença, avaliação nova da turma) e as aulas em aberto.
// O conteúdo técnico (temas e técnicas da grade GB) fica na tela da aula.
import { paraAvaliarSemana } from "../../logica/avaliacao-professor.js";
import { esc, saudacao, dataCurta, horaTexto } from "../../aluno/ui/util.js";
import { programaTexto, pegarAula, cardDaAula, agoraHHMM } from "./comum.js";
import { resumoDoInicio } from "../../logica/portal-professor.js";
import { hojeISO } from "../../logica/datas.js";

const link = a => `#aula/${encodeURIComponent(a.turmaId)}/${a.data}`;
const nota = n => String(n).replace(".", ",");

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
    el.innerHTML = `
      <header class="pp-topo"><div class="logo pp-logo" role="img" aria-label="Academia"></div>
        <div><small class="muted">${esc(saudacao())}</small><h2>${esc((e.eu.nome || "").split(" ")[0] || "Professor")}</h2></div></header>
      <h3 class="pp-sec">${r.hoje.length ? `Suas aulas de hoje · ${esc(dataCurta(hoje))}` : "Sua próxima aula"}</h3>
      ${prox ? `<div class="pp-dia">${(r.hoje.some(x => x.aula.id === prox.id) ? r.hoje : [{ aula: prox, passou: false }]).map(({ aula: a, passou }) => cardDaAula(e, a, { hoje, agora, passou, destaque: a.id === prox.id })).join("")}</div>`
      : '<section class="card"><p class="muted" style="margin:0">Nenhuma aula sua nos próximos 28 dias.</p></section>'}
      <h3 class="pp-sec">Esta semana</h3>
      <section class="card pp-semana"><p><b>${r.semana.dadas}</b> de ${r.semana.total} ${r.semana.total === 1 ? "aula dada" : "aulas dadas"}</p>
        <div class="cr-barra"><i style="width:${r.semana.total ? Math.round(r.semana.dadas / r.semana.total * 100) : 0}%"></i></div></section>
      <a class="pp-livre pp-avaliar" href="#avaliar/semana"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>
        <span><b>Avaliações</b><small>${treinaram ? `${treinaram} ${treinaram === 1 ? "aluno treinou" : "alunos treinaram"} com você esta semana` : "Como foi a semana de cada aluno"}</small></span><i>›</i></a>
      <h3 class="pp-sec">Pendências</h3>
      ${pendentes.length ? `<div class="pp-lista">${pendentes.join("")}</div>` : '<p class="muted pp-vazio">Tudo em dia.</p>'}
      <h3 class="pp-sec">Aulas em aberto que você pode pegar</h3>
      ${abertas.length ? `<div class="pp-lista">${abertas.map((a, i) => `<div class="pp-linha"><div><b>${esc(dataCurta(a.data))} · ${horaTexto(a.horario)}</b><small>${esc(programaTexto(a.programa))}</small></div>
        <button class="btn peq" data-pegar="${i}">Pegar</button></div>`).join("")}</div>`
      : '<p class="muted pp-vazio">Nenhuma aula em aberto agora.</p>'}
      <a class="pp-livre" href="#cronometro"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/></svg><span><b>Cronômetro livre</b><small>Para usar fora do horário de aula</small></span><i>›</i></a>`;
    el.querySelectorAll("[data-pegar]").forEach(b => b.onclick = () => pegarAula(ctx, abertas[Number(b.dataset.pegar)]));
  }
};
