// Agenda do professor: faixa da semana no topo (segunda a domingo, setas para trocar de semana, "Hoje" para
// voltar) e, embaixo, as aulas do dia escolhido em linhas de consulta (início e término, programa, tema).
// Serve para ver o que aconteceu e se programar; dar a aula é pelo Início. Vai de 90 dias atrás a 28 à frente.
// Dia que já passou mostra quantos vieram e quantos avaliaram; dia sem aula sua mostra as em aberto para pegar.
// Aula sua que ainda vai acontecer tem o botão ⋯ (editar, assunto extra, passar) para organizar.
import { esc, dataCurta, horaTexto, mesAno } from "../../aluno/ui/util.js";
import { segundaDaSemana, somarDias, hojeISO, diaSemana } from "../../logica/datas.js";
import { faixaDaSemana, mesDaAgenda, aulasDoDia, naHoraDaAula } from "../../logica/portal-professor.js";
import { programaTexto, pegarAula, tituloDaAula, agoraHHMM, opcoesDaAula } from "./comum.js";

const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
// A semana, o dia, o modo (semana ou mês) e o mês aberto ficam quando os dados chegam e a tela redesenha.
const sel = { semana: "", dia: "", modo: "semana", mes: "" };
const mudarMes = (m, n) => { let [a, mm] = m.split("-").map(Number); mm += n; if (mm < 1) { mm = 12; a--; } if (mm > 12) { mm = 1; a++; } return `${a}-${String(mm).padStart(2, "0")}`; };
const rotuloDia = x => `${esc(dataCurta(x.data))}${x.aulas ? `, ${x.aulas} aula${x.aulas === 1 ? "" : "s"} sua${x.aulas === 1 ? "" : "s"}` : ", sem aula sua"}`;

export default {
  menu: "agenda",
  vivo: true,
  montar(el, _p, ctx) {
    const e = ctx.estado, hoje = hojeISO(), agora = agoraHHMM();
    if (!sel.semana) { sel.semana = segundaDaSemana(hoje); sel.dia = hoje; }
    const passou = a => a.data < hoje || (a.data === hoje && String(a.horario) < agora && !naHoraDaAula(a, hoje, agora));
    const termino = a => { const [h, m] = String(a.horario).split(":").map(Number), t = h * 60 + (m || 0) + (Number(a.turma?.duracaoMin) || 60);
      return `${String(Math.floor(t / 60) % 24).padStart(2, "0")}h${String(t % 60).padStart(2, "0")}`; };
    // Linha de informação: o que aconteceu (presentes, avaliações) ou o que vem (em andamento, assunto extra).
    const info = a => {
      if (naHoraDaAula(a, hoje, agora)) return '<em class="pp-ag-agora">Em andamento</em>';
      const assunto = e.assunto(a.id);
      if (!passou(a)) return assunto ? `Assunto extra: ${esc(assunto)}` : "";
      const n = e.presentes(a.turmaId, a.data).length, f = e.espelho?.feedback?.[a.id];
      return `${n ? `${n} presente${n === 1 ? "" : "s"}` : "Presença não lançada"}${f ? ` · ${f.respostas} ${f.respostas === 1 ? "avaliou" : "avaliaram"}` : ""}`;
    };
    const futura = a => !passou(a) && !naHoraDaAula(a, hoje, agora);
    const linha = (a, i) => `<div class="pp-ag-item"><a class="pp-ag-linha${passou(a) ? " passou" : ""}" href="#aula/${encodeURIComponent(a.turmaId)}/${a.data}">
        <span class="pp-ag-hora"><b>${horaTexto(a.horario)}</b><small>${termino(a)}</small></span>
        <span class="pp-ag-tit"><span class="pp-prog ${a.categoria === "kids" ? "kids" : ""}">${esc(programaTexto(a.programa))}</span><b>${esc(tituloDaAula(e, a))}</b>${info(a) ? `<small>${info(a)}</small>` : ""}</span>
        ${futura(a) ? "" : '<span class="pp-seta" aria-hidden="true">›</span>'}</a>
        ${futura(a) ? `<button class="pp-ag-mais" data-opcoes="${i}" aria-label="Organizar a aula das ${horaTexto(a.horario)}">⋯</button>` : ""}</div>`;

    function desenhar() {
      const f = faixaDaSemana(e, hoje, sel.semana), d = aulasDoDia(e, sel.dia), n = d.minhas.length, noMes = sel.modo === "mes";
      const m = noMes ? mesDaAgenda(e, hoje, sel.mes) : null;
      const dia = x => `<button class="pp-dia-b${x.data === sel.dia ? " on" : ""}${x.hoje ? " hoje" : ""}" data-dia="${x.data}"${x.dentro === false ? " disabled" : ""} aria-label="${rotuloDia(x)}" aria-pressed="${x.data === sel.dia}">
          ${noMes ? "" : `<small>${DIAS[diaSemana(x.data)]}</small>`}<b>${Number(x.data.slice(8))}</b><i${x.aulas ? "" : " hidden"}></i></button>`;
      el.innerHTML = `<h2 class="pp-titulo">Agenda</h2>
        <section class="card pp-faixa">
          <div class="pp-faixa-cab">
            ${noMes ? `<button class="pp-faixa-nav" data-mes="-1"${m.antes ? "" : " disabled"} aria-label="Mês anterior">‹</button>`
              : `<button class="pp-faixa-nav" data-sem="-7"${f.antes ? "" : " disabled"} aria-label="Semana anterior">‹</button>`}
            <button class="pp-ver-mes" id="pp-ver-mes" aria-expanded="${noMes}">${esc(mesAno(noMes ? `${sel.mes}-01` : sel.dia))}<i aria-hidden="true">›</i></button>
            ${noMes ? `<button class="pp-faixa-nav" data-mes="1"${m.depois ? "" : " disabled"} aria-label="Próximo mês">›</button>`
              : `<button class="pp-faixa-nav" data-sem="7"${f.depois ? "" : " disabled"} aria-label="Próxima semana">›</button>`}
            <button class="pp-faixa-hoje" id="pp-hoje"${sel.dia === hoje ? " disabled" : ""}>Hoje</button>
          </div>
          ${noMes ? `<div class="pp-faixa-dias pp-mes">${["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map(x => `<small class="pp-mes-sem">${x}</small>`).join("")}${"<span></span>".repeat(m.vazios)}${m.dias.map(dia).join("")}</div>`
            : `<div class="pp-faixa-dias">${f.dias.map(dia).join("")}</div>`}
        </section>
        <h3 class="pp-sec">${esc(dataCurta(sel.dia))}${n ? ` · ${n} aula${n === 1 ? "" : "s"} sua${n === 1 ? "" : "s"}` : ""}</h3>
        ${n ? `<div class="pp-lista pp-ag">${d.minhas.map(linha).join("")}</div>`
          : '<p class="muted pp-vazio">Sem aula sua neste dia.</p>'}
        ${d.abertas.length ? `<h3 class="pp-sec">Em aberto neste dia</h3><div class="pp-lista">${d.abertas.map((a, i) => `<div class="pp-linha"><div><b>${horaTexto(a.horario)}</b><small>${esc(programaTexto(a.programa))}</small></div>
            <button class="btn peq" data-pegar="${i}">Pegar</button></div>`).join("")}</div>` : ""}`;
      el.querySelectorAll("[data-sem]").forEach(b => b.onclick = () => {
        sel.semana = somarDias(sel.semana, Number(b.dataset.sem));
        const dias = faixaDaSemana(e, hoje, sel.semana).dias;
        sel.dia = (dias.find(x => x.hoje) || dias.find(x => x.aulas) || dias[0]).data;
        desenhar();
      });
      // Escolher o dia no mês volta para a semana daquele dia.
      el.querySelectorAll("[data-dia]").forEach(b => b.onclick = () => { sel.dia = b.dataset.dia; sel.semana = segundaDaSemana(sel.dia); sel.modo = "semana"; desenhar(); });
      el.querySelectorAll("[data-mes]").forEach(b => b.onclick = () => { sel.mes = mudarMes(sel.mes, Number(b.dataset.mes)); desenhar(); });
      el.querySelector("#pp-ver-mes").onclick = () => { sel.modo = noMes ? "semana" : "mes"; sel.mes = sel.dia.slice(0, 7); desenhar(); };
      el.querySelector("#pp-hoje").onclick = () => { sel.semana = segundaDaSemana(hoje); sel.dia = hoje; sel.modo = "semana"; desenhar(); };
      el.querySelectorAll("[data-pegar]").forEach(b => b.onclick = () => pegarAula(ctx, d.abertas[Number(b.dataset.pegar)]));
      el.querySelectorAll("[data-opcoes]").forEach(b => b.onclick = () => opcoesDaAula(ctx, d.minhas[Number(b.dataset.opcoes)]));
    }
    desenhar();
  }
};
