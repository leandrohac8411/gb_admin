// Ganhos do professor: quanto ele vai receber no mês (aulas dadas × valor por aula) e a previsão,
// mais os 5 meses anteriores com o valor fechado e se já foi pago. Vem do espelho dele (só os dados dele).
import { esc, dataCurta, horaTexto, nomeMes } from "../../aluno/ui/util.js";
import { programaTexto } from "./comum.js";

const reais = v => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const mesTexto = comp => { const [a, m] = comp.split("-").map(Number); const n = nomeMes(m); return `${n[0].toUpperCase()}${n.slice(1)} ${a}`; };
const ultimoDia = comp => { const [a, m] = comp.split("-").map(Number); return `${String(new Date(Date.UTC(a, m, 0)).getUTCDate()).padStart(2, "0")}/${String(m).padStart(2, "0")}`; };
const plural = (n, s, p) => `${n} ${n === 1 ? s : p}`;

function situacao(m, passado) {
  if (m.pago) return '<span class="pp-sit pago">Pago</span>';
  if (m.fechado) return '<span class="pp-sit fechado">Fechado · a receber</span>';
  return passado ? '<span class="pp-sit fechado">Aguardando fechamento</span>' : '<span class="pp-sit aberto">Em aberto</span>';
}

const listaAulas = m => m.aulas.length
  ? `<ul class="pp-ganho-aulas">${m.aulas.map(a => `<li><span><b>${esc(dataCurta(a.data))} · ${horaTexto(a.horario)}</b> <small>${esc(programaTexto(a.programa))}</small></span>
      <em>${plural(a.alunos, "aluno", "alunos")}${a.convidados ? ` + ${plural(a.convidados, "convidado", "convidados")}` : ""}</em></li>`).join("")}</ul>`
  : '<p class="muted" style="margin:0;font-size:13px">Nenhuma aula contou neste mês.</p>';

export default {
  menu: "ganhos",
  vivo: true,
  montar(el, _p, ctx) {
    const meses = ctx.estado.espelho?.pagamentos || [];
    if (!meses.length) {
      el.innerHTML = '<h2 class="pp-titulo">Ganhos</h2><p class="muted pp-vazio">Os valores aparecem aqui assim que a academia atualizar o painel.</p>';
      return;
    }
    const [atual, ...antes] = meses;
    const semValor = !atual.valorAula;
    el.innerHTML = `<h2 class="pp-titulo">Ganhos</h2>
      <section class="card pp-ganho">
        <div class="pp-ganho-cab"><span>${esc(mesTexto(atual.comp))}</span>${situacao(atual)}</div>
        <b class="pp-ganho-valor">${reais(atual.total)}</b>
        <small class="muted">${atual.fechado ? `Valor fechado pela academia · ${plural(atual.aulas.length, "aula", "aulas")}`
          : `${plural(atual.aulas.length, "aula dada", "aulas dadas")} até agora × ${reais(atual.valorAula)}`}</small>
        ${!atual.fechado && atual.restantes ? `<div class="pp-ganho-prev"><span>Previsão até ${ultimoDia(atual.comp)}</span><b>${reais(atual.previsto)}</b>
          <small class="muted">${atual.restantes === 1 ? "Se a aula sua que ainda falta tiver aluno." : `Se as ${atual.restantes} aulas suas que ainda faltam tiverem aluno.`}</small></div>` : ""}
        ${semValor ? '<p class="aviso" style="margin:0">A academia ainda não cadastrou o seu valor por aula. Fale com a recepção.</p>' : ""}
        <details class="pp-ganho-det"><summary>Aulas que contaram</summary>${listaAulas(atual)}</details>
      </section>
      <h3 class="pp-sec">Meses anteriores</h3>
      <div class="card pp-ganho-meses">${antes.map(m => `<details><summary><span><b>${esc(mesTexto(m.comp))}</b><small>${plural(m.aulas.length, "aula", "aulas")}</small></span>
          <span class="pp-ganho-dir"><b>${reais(m.total)}</b>${situacao(m, true)}</span></summary>${listaAulas(m)}</details>`).join("")}</div>
      <p class="muted" style="font-size:12.5px;text-align:center;margin:0">A aula conta quando tem pelo menos um aluno ou convidado com presença. Se faltar alguma, fale com a recepção antes do fechamento do mês.</p>`;
  }
};
