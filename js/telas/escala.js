// Escala dos professores: a semana com quem dá cada aula. O admin escala outro professor numa data
// (só quem pode dar o programa) ou deixa em aberto; as trocas feitas pelos professores no /professor aparecem aqui.
import { esc, toast, horaTexto } from "../ui/util.js";
import { hojeISO, somarDias, segundaDaSemana, deISO } from "../logica/datas.js";
import { aulasDoPeriodo, professoresHabilitados, definirProfessorDaAula } from "../logica/escala.js";
import { cabecalho, etiquetaPrograma, DIAS_LONGOS } from "./comum.js";

const estado = { semana: null };
const assuntos = new Map(); // semana -> Map(id -> { texto, tema, tecnicas }), lidos do banco uma vez por semana
const ddmm = iso => { const { dia, mes } = deISO(iso); return `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}`; };

export default {
  titulo: "Escala",
  montar(el, params, ctx) {
    const { store } = ctx, d = store.dados, hoje = hojeISO();
    if (!estado.semana) estado.semana = segundaDaSemana(hoje);
    const ini = estado.semana, fim = somarDias(ini, 6);
    const aulas = aulasDoPeriodo(d, ini, fim), profs = d.professores || [];
    const nome = id => profs.find(p => p.id === id)?.nome || "—";
    const ex = new Map((d.aulasDadas || []).map(x => [x.id, x]));
    const doBanco = assuntos.get(ini);
    if (!doBanco && store.modo === "painel") {
      assuntos.set(ini, new Map());
      import("../nuvem/portal.js").then(m => m.lerAssuntos(ini, fim))
        .then(l => { assuntos.set(ini, new Map(l.map(x => [x.id, x]))); if (el.isConnected) ctx.redesenhar(); })
        .catch(e => console.error(e));
    }
    const semProg = profs.filter(p => !(p.programas || []).length);
    const dias = [...new Set(aulas.map(a => a.data))];
    const linha = a => {
      const t = d.turmas.find(x => x.id === a.turmaId), e = ex.get(a.id), passou = a.data < hoje;
      const opcoes = professoresHabilitados(profs, t);
      if (a.professorId && !opcoes.some(p => p.id === a.professorId)) opcoes.push({ id: a.professorId, nome: `${nome(a.professorId)} (sem o programa)` });
      const quem = passou ? `<span>${a.professorId ? esc(nome(a.professorId)) : '<b class="esc-aberta-txt">sem professor</b>'}</span>`
        : `<select class="input esc-quem" data-aula="${esc(a.id)}" aria-label="Quem dá a aula de ${DIAS_LONGOS[t.diaSemana]} ${horaTexto(a.horario)}">
            ${opcoes.map(p => `<option value="${esc(p.id)}"${p.id === a.professorId ? " selected" : ""}>${esc(p.nome)}${p.id === a.professorDaTurma ? " (da turma)" : ""}</option>`).join("")}
            <option value=""${a.professorId ? "" : " selected"}>Em aberto</option></select>`;
      const troca = e?.trocadoPor ? `${e.trocadoPor === "painel" ? "mudada no painel" : `passada por ${esc(nome(e.trocadoPor))}`}` : a.professorId !== a.professorDaTurma && a.professorId ? `substitui ${esc(nome(a.professorDaTurma))}` : "";
      const doc = assuntos.get(ini)?.get(a.id), assunto = doc?.texto, plano = doc?.tema || (doc?.tecnicas || [])[0];
      return `<div class="esc-aula${a.professorId ? "" : " aberta"}${passou ? " passou" : ""}">
        <span class="esc-hora">${horaTexto(a.horario)}</span>
        <span class="esc-turma">${etiquetaPrograma(a.programa)}${troca ? `<small class="muted">${troca}</small>` : ""}${plano ? `<small class="esc-assunto">Plano do professor: ${esc(plano)}</small>` : ""}${assunto ? `<small class="esc-assunto">Assunto: ${esc(assunto)}</small>` : ""}</span>
        ${quem}</div>`;
    };
    el.innerHTML = cabecalho("Escala", "Quem dá cada aula da semana. As trocas feitas pelos professores no portal aparecem aqui.") +
      `<div class="card seletor-mes"><div class="sm-mes"><button class="btn sec peq" id="ant" aria-label="Semana anterior">‹</button>
        <div class="sm-nome"><b>${ddmm(ini)} a ${ddmm(fim)}</b>${ini !== segundaDaSemana(hoje) ? '<button class="link" id="atual">Voltar a esta semana</button>' : ""}</div>
        <button class="btn sec peq" id="prox" aria-label="Próxima semana">›</button></div></div>
      ${semProg.length ? `<p class="aviso">Sem programas cadastrados: ${semProg.map(p => esc(p.nome)).join(", ")}. Marque em Professores para eles aparecerem na escala e nas trocas.</p>` : ""}
      <div class="esc-dias">${dias.map(dia => { const l = aulas.filter(a => a.data === dia), abertas = l.filter(a => !a.professorId && a.data >= hoje).length;
        return `<div class="card esc-dia${dia === hoje ? " hoje" : ""}"><div class="card-cab"><h3>${DIAS_LONGOS[new Date(dia + "T12:00:00").getDay()]} · ${ddmm(dia)}</h3>${abertas ? `<span class="pill ruim">${abertas} sem professor</span>` : ""}</div>
          ${l.map(linha).join("")}</div>`; }).join("") || '<div class="vazio">Nenhuma aula nesta semana.</div>'}</div>`;
    el.querySelector("#ant").onclick = () => { estado.semana = somarDias(ini, -7); ctx.redesenhar(); };
    el.querySelector("#prox").onclick = () => { estado.semana = somarDias(ini, 7); ctx.redesenhar(); };
    el.querySelector("#atual")?.addEventListener("click", () => { estado.semana = segundaDaSemana(hoje); ctx.redesenhar(); });
    el.querySelectorAll("[data-aula]").forEach(s => s.onchange = () => {
      const a = aulas.find(x => x.id === s.dataset.aula), para = s.value || null;
      definirProfessorDaAula(store.dados, a.id, para);
      const e = store.dados.aulasDadas.find(x => x.id === a.id);
      if (e) { e.trocadoPor = "painel"; delete e.trocadoEm; } // mudança do próprio painel não vira aviso no sino
      store.salvar();
      // A troca também vai para o banco dos professores (é por ela que a regra sabe quem é o dono da aula).
      if (store.modo === "painel") import("../nuvem/portal.js").then(m => m.gravarTroca({ turmaId: a.turmaId, data: a.data, de: "painel", para }))
        .catch(err => console.error(err));
      toast(para ? `Aula com ${nome(para)}` : "Aula em aberto");
      ctx.redesenhar();
    });
  }
};
