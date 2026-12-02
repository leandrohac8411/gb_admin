// Portal do aluno: próximos eventos da academia (#eventos). Dá para pedir inscrição ou cancelar;
// o pedido entra sozinho na lista quando o GB Admin abre (ordem de chegada, respeitando as vagas). Graduação aparece só como aviso.
import { hojeISO } from "../logica/datas.js";
import { esc, dataLonga, horaTexto, toast, perguntar, abrirFolha } from "../ui/util.js";
import { pedirInscricao } from "../dados.js";

const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const SITUACAO = {
  inscrito: ["ok", "Inscrito ✓"],
  enviado: ["ok", "Inscrição realizada ✓"],
  saindo: ["espera", "Cancelamento enviado"],
  esgotado: ["cinza", "Vagas esgotadas"]
};
const reais = v => `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
// Aviso com um botão só (depois de se inscrever).
const avisar = (titulo, texto) => abrirFolha((el, fechar) => {
  el.innerHTML = `<h3>${esc(titulo)}</h3><p class="muted" style="margin:0">${esc(texto)}</p><button class="btn" id="ok">Entendi</button>`;
  el.querySelector("#ok").onclick = fechar;
});
const acomp = new Map(); // acompanhantes escolhidos antes de enviar (por evento)

export default {
  menu: "inicio",
  vivo: true,
  montar(el, _p, { estado: e }) {
    const hoje = hojeISO(), lista = e.eventos || [];
    const cartao = ev => {
      const [, m, d] = ev.data.split("-"), s = SITUACAO[ev.situacao], confra = ev.tipo === "Confraternização";
      const n = acomp.has(ev.id) ? acomp.get(ev.id) : ev.acompanhantes;
      const podeMexer = ev.podeInscrever || ev.situacao === "inscrito" || ev.situacao === "enviado" || ev.situacao === "saindo";
      const cancelaAte = ev.data > hoje;
      let acoes = "";
      if (ev.tipo === "Graduação") acoes = `<p class="ev-aviso">${ev.situacao === "inscrito" ? "Você está na lista desta graduação. 🥋" : "A lista da graduação é montada pela academia."}</p>`;
      else if (ev.situacao === "livre") acoes = `<button class="btn" data-entrar="${esc(ev.id)}">Quero participar</button>`;
      else if (ev.situacao === "enviado") acoes = `${confra && n !== ev.acompanhantes ? `<button class="btn" data-entrar="${esc(ev.id)}">Atualizar acompanhantes</button>` : ""}<button class="btn ghost" data-sair="${esc(ev.id)}">Cancelar inscrição</button>`;
      else if (ev.situacao === "saindo") acoes = `<button class="btn ghost" data-entrar="${esc(ev.id)}">Quero continuar inscrito</button>`;
      else if (ev.situacao === "inscrito") acoes = `${confra && n !== ev.acompanhantes ? `<button class="btn" data-entrar="${esc(ev.id)}">Atualizar acompanhantes</button>` : ""}
        ${cancelaAte ? `<button class="btn ghost" data-sair="${esc(ev.id)}">Cancelar inscrição</button>` : '<p class="ev-aviso">No dia do evento não dá mais para cancelar por aqui.</p>'}`;
      return `<article class="card ev-cartao">
        <div class="ev-cab"><div class="ev-dia"><b>${d}</b><small>${MES[Number(m) - 1]}</small></div>
          <div class="ev-tit"><span class="ev-tipo">${esc(ev.tipo)}</span><b>${esc(ev.titulo)}</b>
            <small>${dataLonga(ev.data)} · ${horaTexto(ev.hora)}${ev.local ? ` · ${esc(ev.local)}` : ""}</small></div></div>
        ${ev.descricao ? `<p class="ev-desc">${esc(ev.descricao)}</p>` : ""}
        ${s ? `<span class="ev-sit ${s[0]}">${s[1]}</span>` : ""}
        ${ev.tipo !== "Graduação" && ev.situacao === "livre" ? `<small class="muted">${ev.restantes} vaga${ev.restantes === 1 ? "" : "s"} restante${ev.restantes === 1 ? "" : "s"}</small>` : ""}
        ${ev.pago ? `<div class="ev-info"><span>Valor</span><b>${esc(ev.valor && (ev.situacao === "inscrito") ? reais(ev.valor) : ev.preco)}</b></div>` : ""}
        ${ev.pago && (ev.situacao === "inscrito" || ev.situacao === "enviado") ? (ev.pagou ? '<p class="ev-pag ok">Pagamento confirmado ✓</p>' : '<p class="ev-pag">Pagamento pendente: procure a secretaria da academia.</p>') : ""}
        ${ev.tipo === "Campeonato" && ev.categoria ? `<div class="ev-info"><span>Sua categoria</span><b>${esc(ev.categoria)}</b></div>` : ""}
        ${confra && podeMexer && ev.situacao !== "saindo" ? `<div class="ev-info"><span>Acompanhantes</span><span class="step"><button data-menos="${esc(ev.id)}" aria-label="Menos acompanhantes">−</button><b>${n}</b><button data-mais="${esc(ev.id)}" aria-label="Mais acompanhantes">+</button></span></div>` : ""}
        ${acoes}
      </article>`;
    };
    el.innerHTML = `
      <div class="turma-topo"><a class="back" href="#inicio" aria-label="Voltar">←</a><div><small>${esc(e.academia?.nome || "Academia")}</small><b>Eventos</b></div></div>
      <div class="ev-lista">${lista.length ? lista.map(cartao).join("") : '<div class="card ev-vazio"><b>Nenhum evento marcado.</b><p class="muted">Quando a academia marcar um campeonato, seminário ou confraternização, ele aparece aqui.</p></div>'}</div>
`;

    const ev = id => lista.find(x => x.id === id);
    const enviar = async (id, quer) => {
      const x = ev(id);
      try {
        await pedirInscricao(id, quer, quer ? (acomp.has(id) ? acomp.get(id) : x?.acompanhantes || 0) : 0);
        acomp.delete(id);
        if (!quer) toast("Inscrição cancelada");
        else if (x?.situacao === "inscrito" || x?.situacao === "enviado") toast("Inscrição atualizada");
        else avisar("Inscrição realizada!", x?.pago ? `Sua inscrição em ${x.titulo} foi realizada. Procure a secretaria da academia para fazer o pagamento (${x.preco}).` : `Sua inscrição em ${x?.titulo || "o evento"} foi realizada.`);
      } catch (err) {
        console.error(err);
        toast(err?.code === "permission-denied" ? "Esse evento não está aceitando inscrições agora." : "Não consegui enviar. Confira a internet.");
      }
    };
    el.querySelectorAll("[data-entrar]").forEach(b => b.onclick = () => { b.disabled = true; enviar(b.dataset.entrar, true); });
    el.querySelectorAll("[data-sair]").forEach(b => b.onclick = async () => {
      const x = ev(b.dataset.sair);
      if (x?.situacao === "inscrito" && !await perguntar("Cancelar inscrição?", `Você sai da lista de ${x.titulo}. Se mudar de ideia, dá para pedir de novo enquanto tiver vaga.`, "Cancelar inscrição", "Voltar")) return;
      b.disabled = true; enviar(b.dataset.sair, false);
    });
    const mudar = (id, d) => { const x = ev(id), atual = acomp.has(id) ? acomp.get(id) : x?.acompanhantes || 0; acomp.set(id, Math.max(0, Math.min(10, atual + d))); this.montar(el, _p, { estado: e }); };
    el.querySelectorAll("[data-menos]").forEach(b => b.onclick = () => mudar(b.dataset.menos, -1));
    el.querySelectorAll("[data-mais]").forEach(b => b.onclick = () => mudar(b.dataset.mais, 1));
  }
};
