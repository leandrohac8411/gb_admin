import { hojeISO, segundaDaSemana, somarDias, deISO } from "../logica/datas.js";
import { semanaDoCiclo, CICLO_SEMANAS, temaDoDia } from "../logica/ciclo.js";
import { esc, temaCurto, posicaoDoTema, horaTexto } from "../ui/util.js";
import { turmasDoDia, etiquetaPrograma } from "./comum.js";

const NOMES = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
let diaEscolhido = null, semanas = 0; // semanas: 0 = esta, -1 = a passada... (até -4: a lista de presentes guarda 30 dias); +1 = a que vem


export default {
  menu: "grade",
  vivo: true,
  montar(el, _p, { estado: e }) {
    const hoje = hojeISO();
    const seg = somarDias(segundaDaSemana(hoje), semanas * 7);
    const dias = [0, 1, 2, 3, 4, 5].map(i => somarDias(seg, i));
    if (!diaEscolhido || !dias.includes(diaEscolhido)) diaEscolhido = dias.includes(hoje) ? hoje : semanas > 0 ? dias[0] : dias[dias.length - 1];
    const turmas = turmasDoDia(e.grade, diaEscolhido);

    const ciclos = ["GB1", "GB2"].map(p => {
      const s = semanaDoCiclo(diaEscolhido, e.ancoras, p);
      if (!s) return "";
      // O tema é o da aula do dia escolhido (qua/qui = Aula B); a próxima semana, a mesma aula de lá.
      const { aula, tema } = temaDoDia(e.curriculo, p, s, diaEscolhido);
      const prox = s % CICLO_SEMANAS + 1;
      const temaProx = temaDoDia(e.curriculo, p, prox, somarDias(diaEscolhido, 7)).tema;
      return `<div class="card cyc">
        <div class="k">Ciclo ${p} · semana ${s} de ${CICLO_SEMANAS}${aula ? ` · aula ${aula}` : ""}</div>
        <div class="cycbar" aria-hidden="true">${Array.from({ length: CICLO_SEMANAS }, (_, i) => `<i class="${i + 1 < s ? "done" : i + 1 === s ? "cur" : ""}"></i>`).join("")}</div>
        <h4>${esc(tema ? temaCurto(tema) : "Tema a registrar")}</h4>
        ${tema ? `<p>${esc(posicaoDoTema(tema))}</p>` : `<p>O tema desta semana ainda não foi cadastrado pela academia.</p>`}
        <div class="sec" style="font-weight:600"><span>Próxima · semana ${prox}</span><span>${esc(temaProx ? temaCurto(temaProx) : "a registrar")}</span></div>
      </div>`;
    }).join("");

    el.innerHTML = `
      <div class="ttl">Grade</div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
        <button class="chip" id="semAnt" aria-label="Semana anterior"${semanas <= -4 ? " disabled" : ""}>‹ Anterior</button>
        <span class="muted" style="font-size:12px">${semanas === 0 ? "Esta semana" : semanas === 1 ? "Semana que vem" : ""}</span>
        <button class="chip" id="semProx" aria-label="Próxima semana"${semanas >= 1 ? " disabled" : ""}>Próxima ›</button>
      </div>
      <div class="days">${dias.map(d => `<button data-dia="${d}" class="${d === diaEscolhido ? "on" : ""} ${d === hoje ? "tod" : ""}">${NOMES[new Date(d + "T12:00").getDay()]}<b>${deISO(d).dia}</b></button>`).join("")}</div>
      ${ciclos}
      <div class="cls">${turmas.map(t => { const prof = e.professorDaAula(t.id, diaEscolhido), extra = e.assuntoDaAula(t.id, diaEscolhido); return `
        ${diaEscolhido <= hoje ? `<a class="row" href="#turma/${encodeURIComponent(t.id)}/${diaEscolhido}" style="text-decoration:none;color:inherit">` : '<div class="row">'}
          <span class="t">${esc(horaTexto(t.horario))}</span>
          <span class="d">${prof ? esc(prof) : "Professor a definir"}<small>${t.aula ? "Aula " + esc(t.aula) + " · " : ""}${esc(t.duracaoMin || 60)} min</small>${extra ? `<span class="extra"><b>Extra</b> ${esc(extra)}</span>` : ""}</span>
          ${etiquetaPrograma(t.programa)}
        ${diaEscolhido <= hoje ? "</a>" : "</div>"}`; }).join("") || '<p class="vazio">Sem turmas neste dia.</p>'}</div>
`;

    el.querySelectorAll("[data-dia]").forEach(b => b.onclick = () => { diaEscolhido = b.dataset.dia; this.montar(el, _p, { estado: e }); });
    el.querySelector("#semAnt").onclick = () => { if (semanas > -4) { semanas--; diaEscolhido = null; this.montar(el, _p, { estado: e }); } };
    el.querySelector("#semProx").addEventListener("click", () => { if (semanas >= 1) return; semanas++; diaEscolhido = null; this.montar(el, _p, { estado: e }); });
  }
};
