// Agenda do professor: as aulas dele nos próximos 28 dias, uma semana por bloco (só a atual aberta),
// com Passar aula, Editar aula e Assunto extra. Embaixo, "Aulas anteriores": calendário dos últimos 90 dias.
import { esc, dataCurta, horaTexto, dataLonga, mesAno } from "../../aluno/ui/util.js";
import { segundaDaSemana, somarDias, hojeISO, diaSemana } from "../../logica/datas.js";
import { programaTexto, passarAula, assuntoExtra, editarAula, temasDe } from "./comum.js";

// O que o professor abriu ou fechou fica assim quando os dados chegam e a tela redesenha.
const escolhas = new Map();
// Calendário das aulas anteriores: o mês que está na tela e o dia escolhido.
const cal = { mes: "", dia: "" };

const porSemana = aulas => {
  const m = new Map();
  for (const a of aulas) { const s = segundaDaSemana(a.data); (m.get(s) || m.set(s, []).get(s)).push(a); }
  return [...m];
};
const periodo = s => `${dataLonga(s).slice(0, 5)} a ${dataLonga(somarDias(s, 6)).slice(0, 5)}`;

export default {
  menu: "agenda",
  vivo: true,
  montar(el, _p, ctx) {
    const e = ctx.estado, estaSemana = segundaDaSemana(hojeISO());
    const aberto = (chave, padrao) => (escolhas.has(chave) ? escolhas.get(chave) : padrao) ? " open" : "";
    const sub = a => {
      const tema = temasDe(e, a)[0], prof = e.nomeProfessor(a.professorId) || e.eu.nome;
      return `${esc(programaTexto(a.programa))}${tema ? ` · sem. ${tema.semana}` : ""}${e.planoDoDia(a.id) ? " · plano próprio" : ""}${prof ? ` · com o professor ${esc(prof)}` : ""}`;
    };
    const linha = a => {
      const assunto = e.assunto(a.id);
      return `<div class="card pp-aula">
        <a class="pp-aula-topo" href="#aula/${encodeURIComponent(a.turmaId)}/${a.data}">
          <div><b>${esc(dataCurta(a.data))} · ${horaTexto(a.horario)}</b><small>${sub(a)}</small></div><i aria-hidden="true">›</i></a>
        ${assunto ? `<p class="pp-assunto"><b>Assunto extra:</b> ${esc(assunto)}</p>` : ""}
        <div class="pp-acoes"><button class="btn ghost peq" data-passar="${esc(a.id)}">Passar aula</button><button class="btn ghost peq" data-editar="${esc(a.id)}">Editar aula</button><button class="btn ghost peq" data-assunto="${esc(a.id)}">Assunto extra</button></div>
      </div>`;
    };
    // Aula que já passou: linha curta com o tema e quantos vieram; toca para abrir.
    const passada = a => {
      const tema = e.planoDoDia(a.id)?.tema || temasDe(e, a).map(t => t.tema.split(":").pop().trim())[0] || "";
      const n = e.presentes(a.turmaId, a.data).length, f = e.espelho?.feedback?.[a.id];
      return `<a class="pp-passada" href="#aula/${encodeURIComponent(a.turmaId)}/${a.data}">
        <span><b>${esc(dataCurta(a.data))} · ${horaTexto(a.horario)}</b> <small>${esc(programaTexto(a.programa))}</small>${tema ? `<small class="pp-passada-tema">${esc(tema)}</small>` : ""}</span>
        <em>${n} presente${n === 1 ? "" : "s"}${f ? `<small class="pp-fb-qtd">${f.respostas} ${f.respostas === 1 ? "avaliou" : "avaliaram"}</small>` : ""}</em></a>`;
    };
    const semanas = porSemana(e.minhasAulas), passadas = e.aulasPassadas || [];
    // Calendário: dias com aula sua marcados; tocando no dia, aparecem as aulas dele embaixo.
    const porDia = new Map();
    for (const a of passadas) (porDia.get(a.data) || porDia.set(a.data, []).get(a.data)).push(a);
    const primeiro = passadas.length ? passadas[passadas.length - 1].data : "", ultimo = passadas[0]?.data || "";
    if (!cal.dia || !porDia.has(cal.dia)) cal.dia = ultimo;
    if (!cal.mes || cal.mes < primeiro.slice(0, 7) || cal.mes > ultimo.slice(0, 7)) cal.mes = cal.dia.slice(0, 7);
    const mudarMes = (m, n) => { let [a, mm] = m.split("-").map(Number); mm += n; if (mm < 1) { mm = 12; a--; } if (mm > 12) { mm = 1; a++; } return `${a}-${String(mm).padStart(2, "0")}`; };
    const calendario = () => {
      const ini = `${cal.mes}-01`, vazios = (diaSemana(ini) + 6) % 7, dias = [];
      for (let d = ini; d.startsWith(cal.mes); d = somarDias(d, 1)) dias.push(d);
      const ant = mudarMes(cal.mes, -1) >= primeiro.slice(0, 7), prox = mudarMes(cal.mes, 1) <= ultimo.slice(0, 7);
      const doDia = porDia.get(cal.dia) || [];
      return `<div class="card pp-cal">
          <div class="pp-cal-cab"><button class="pp-cal-nav" data-mes="-1"${ant ? "" : " disabled"} aria-label="Mês anterior">‹</button><b>${esc(mesAno(ini))}</b><button class="pp-cal-nav" data-mes="1"${prox ? "" : " disabled"} aria-label="Próximo mês">›</button></div>
          <div class="pp-cal-grade">${["S", "T", "Q", "Q", "S", "S", "D"].map(x => `<span class="pp-cal-sem">${x}</span>`).join("")}${"<span></span>".repeat(vazios)}
            ${dias.map(d => { const n = porDia.get(d)?.length || 0;
              return n ? `<button class="pp-cal-dia tem${d === cal.dia ? " on" : ""}" data-dia="${d}" aria-label="${esc(dataCurta(d))}, ${n} aula${n === 1 ? "" : "s"}">${Number(d.slice(8))}<i></i></button>`
                : `<span class="pp-cal-dia${d === hojeISO() ? " hoje" : ""}">${Number(d.slice(8))}</span>`; }).join("")}</div>
        </div>
        ${doDia.length ? `<h3 class="pp-sec">${esc(dataCurta(cal.dia))}</h3><div class="card pp-passadas">${doDia.slice().sort((x, y) => String(x.horario).localeCompare(String(y.horario))).map(passada).join("")}</div>` : ""}`;
    };
    const nAulas = l => `${l.length} aula${l.length === 1 ? "" : "s"}`;
    el.innerHTML = `<h2 class="pp-titulo">Agenda</h2>
      ${semanas.length ? semanas.map(([s, aulas], i) => `<details class="pp-semana${s === estaSemana ? " atual" : ""}" data-chave="${s}"${aberto(s, i === 0)}>
          <summary><span>${s === estaSemana ? "Esta semana" : s === somarDias(estaSemana, 7) ? "Próxima semana" : "Semana"} <small>${esc(periodo(s))}</small></span><em>${nAulas(aulas)}</em></summary>
          <div class="pp-semana-aulas">${aulas.map(linha).join("")}</div></details>`).join("")
      : '<p class="muted pp-vazio">Nenhuma aula sua nos próximos 28 dias. As aulas em aberto aparecem no Início.</p>'}
      ${passadas.length ? `<details class="pp-semana pp-anteriores" data-chave="anteriores"${aberto("anteriores", false)}>
          <summary><span>Aulas anteriores <small>escolha o dia no calendário</small></span><em>${nAulas(passadas)}</em></summary>
          <div class="pp-semana-aulas" id="pp-cal">${calendario()}</div></details>` : ""}`;
    // Calendário redesenha só ele (sem fechar o bloco).
    const ligarCal = () => {
      const caixa = el.querySelector("#pp-cal");
      if (!caixa) return;
      caixa.querySelectorAll("[data-mes]").forEach(b => b.onclick = () => { cal.mes = mudarMes(cal.mes, Number(b.dataset.mes)); caixa.innerHTML = calendario(); ligarCal(); });
      caixa.querySelectorAll("[data-dia]").forEach(b => b.onclick = () => { cal.dia = b.dataset.dia; caixa.innerHTML = calendario(); ligarCal(); });
    };
    ligarCal();
    el.querySelectorAll("details[data-chave]").forEach(d => d.addEventListener("toggle", () => escolhas.set(d.dataset.chave, d.open)));
    const porId = id => e.minhasAulas.find(a => a.id === id);
    el.querySelectorAll("[data-passar]").forEach(b => b.onclick = () => passarAula(ctx, porId(b.dataset.passar)));
    el.querySelectorAll("[data-assunto]").forEach(b => b.onclick = () => assuntoExtra(ctx, porId(b.dataset.assunto)));
    el.querySelectorAll("[data-editar]").forEach(b => b.onclick = () => editarAula(ctx, porId(b.dataset.editar)));
  }
};
