import { numeroDaAula } from "../logica/metas.js";
import { excluirAula, lerFoto } from "../dados.js";
import { esc, dataLonga, horaTexto, perguntar, toast } from "../ui/util.js";
import { pintarFoto } from "./comum.js";
import { tituloAula } from "./diario.js";
import { irPara } from "../app.js";
import { distanciaTexto } from "../logica/local.js";
import { resumoDaAula } from "../logica/tecnicas.js";
import { notaDaAula, NOTAS } from "../../logica/feedback-aula.js";

const COR = { nao: "#c8201b", asvezes: "#d98a16", bem: "#1f8a5b" };
const TXT = { nao: "não saiu", asvezes: "às vezes", bem: "saiu bem" };
const ICONE = { nao: "✕", asvezes: "~", bem: "✓" };

export default {
  menu: null,
  vivo: true,
  classe: "sem-padding",
  montar(el, [id], { estado: e }) {
    const a = e.aulas.find(x => x.id === id);
    if (!a) { el.innerHTML = '<p class="vazio">Aula não encontrada. <a class="link" href="#diario">Voltar ao diário</a></p>'; return; }
    const r = a.realizada || {};
    const { treinei, revisar } = resumoDaAula(a);
    const nota = notaDaAula(a);
    el.innerHTML = `
      <div class="hero-ph" id="hero">
        <div class="ph-top"><a class="back" href="#diario" aria-label="Voltar">←</a></div>
        <div class="ph-cap"><small>${dataLonga(a.data)} · ${horaTexto(a.horario)} · ${esc(r.programa || "")}</small>
          <b>${r.semana ? `Semana ${r.semana} · ` : ""}${esc(tituloAula(a, e))}</b></div>
      </div>
      <div class="aula-corpo">
        ${a.local ? `<div class="local ${a.local.verificado ? "ok" : "neutro"}"><span>📍 ${a.local.distancia != null ? `Check-in feito na academia <small>(${distanciaTexto(a.local.distancia)})</small>` : "Presença registrada pela academia"}</span></div>` : ""}
        ${treinei.length ? `<div class="card"><div class="k">O que treinei</div><ul class="itens">${treinei.map(t => `<li><i style="background:${COR[t.resultado]}" aria-label="${TXT[t.resultado]}">${ICONE[t.resultado]}</i><span>${esc(t.nome)}<small>${TXT[t.resultado]}${t.categoria ? " · " + esc(t.categoria) : ""}</small></span></li>`).join("")}</ul></div>` : ""}
        ${revisar.length || a.revisar ? `<div class="card"><div class="k" style="color:var(--red)">Para revisar</div>${revisar.length ? `<ul class="itens">${revisar.map(n => `<li><i style="background:var(--red)">↻</i><span>${esc(n)}</span></li>`).join("")}</ul>` : ""}${a.revisar ? `<div class="txt">${esc(a.revisar)}</div>` : ""}</div>` : ""}
        <div class="card" style="display:flex;justify-content:space-between;align-items:center">
          <div><div class="k">Nota da aula</div><b style="font-size:15px;display:block;margin-top:4px">${nota ? `${nota} de 5 · ${NOTAS[nota - 1].nome}` : '<span class="muted" style="font-weight:600">—</span>'}</b></div>
          <div style="text-align:right"><div class="k">Aula nº</div><b style="font-size:18px">${numeroDaAula(e.aulas, a.id)}</b></div>
        </div>
        ${a.dificil?.length ? `<div class="card"><div class="k">O que foi difícil</div><div class="txt">${a.dificil.map(esc).join(", ")}</div></div>` : ""}
        ${a.comentario ? `<div class="card"><div class="k">Comentário para o professor</div><div class="txt">${esc(a.comentario)}</div></div>` : ""}
        ${a.aprendi ? `<div class="card"><div class="k">Anotação</div><div class="txt">${esc(a.aprendi)}</div></div>` : ""}
        ${a.rolaSofri?.length ? `<div class="card"><div class="k">No rola, sofri em</div><div class="txt">${a.rolaSofri.map(esc).join(", ")}</div></div>` : ""}
        ${a.local?.verificado === false ? "" : `<a class="btn ghost" href="#checkin/editar/${a.id}" style="text-decoration:none">Editar aula</a>`}
        ${a.aprendi || a.revisar || a.dificuldade || a.nota || a.comentario || a.tecnicas?.length ? '<button class="out" id="del">Apagar anotações</button>' : ""}
      </div>`;
    const hero = el.querySelector("#hero");
    hero.style.background = "linear-gradient(135deg,#2c2c33,#5b5257)"; // a foto da academia, se houver, entra por cima
    if (a.fotoId) {
      pintarFoto(e.uid, a.fotoId, hero);
      hero.style.cursor = "zoom-in";
      hero.onclick = async ev => {
        if (ev.target.closest(".back")) return;
        const dados = await lerFoto(e.uid, a.fotoId);
        if (!dados) return;
        const tela = document.createElement("div");
        tela.className = "tela-cheia";
        tela.innerHTML = `<img src="${dados}" alt="Foto da aula de ${dataLonga(a.data)}"><button class="back" aria-label="Fechar">✕</button>`;
        tela.querySelector("button").onclick = () => tela.remove();
        document.body.appendChild(tela);
      };
    }
    el.querySelector("#del")?.addEventListener("click", async () => {
      if (!await perguntar("Apagar as anotações desta aula?", "O que você escreveu some. A presença continua, porque é registrada pela academia.", "Apagar", "Cancelar")) return;
      await excluirAula(e.uid, a.id);
      toast("Anotações apagadas.");
      irPara("diario");
    });
  }
};
