// Eventos da academia no /professor: os próximos (do espelho da equipe) e "Novo evento".
// O evento que ele cadastra vira um pedido (eventosProfessor); o painel junta nos eventos da academia
// (aparece para os alunos) e apaga o pedido. Enquanto isso, fica como "enviado", e ele pode cancelar.
// Em cada evento, "Vou participar": entra na lista de professores do evento (não ocupa vaga de aluno).
import { esc, dataCurta, horaTexto, abrirFolha, perguntar, toast } from "../../aluno/ui/util.js";
import { hojeISO } from "../../logica/datas.js";

const TIPOS = ["Graduação", "Seminário", "Campeonato", "Confraternização"];
const PUBLICOS = [["todos", "Todos"], ["adulto", "Adultos"], ["kids", "Kids"]];
const nomePublico = v => (PUBLICOS.find(([k]) => k === v) || [, "Todos"])[1];

function novoEvento(ctx) {
  const e = ctx.estado, hoje = hojeISO();
  const op = (lista, atual) => lista.map(v => Array.isArray(v) ? v : [v, v]).map(([v, t]) => `<option value="${esc(v)}"${v === atual ? " selected" : ""}>${esc(t)}</option>`).join("");
  abrirFolha((el, fechar) => {
    el.innerHTML = `<h3>Novo evento</h3><p class="muted" style="margin:0">Vai para os eventos da academia e aparece para os alunos assim que o painel atualizar. A recepção pode editar ou excluir.</p>
      <div class="field"><label for="ev-tit">Nome do evento</label><input class="input" id="ev-tit" maxlength="80" placeholder="Ex.: Seminário de passagem de guarda"></div>
      <div class="field"><label for="ev-tipo">Tipo</label><select class="input" id="ev-tipo">${op(TIPOS, "Seminário")}</select></div>
      <div class="field"><label for="ev-pub">Para quem</label><select class="input" id="ev-pub">${op(PUBLICOS, "todos")}</select></div>
      <div class="pp-dois"><div class="field"><label for="ev-data">Data</label><input class="input" type="date" id="ev-data" min="${hoje}" value="${hoje}"></div>
        <div class="field"><label for="ev-hora">Hora</label><input class="input" type="time" id="ev-hora" value="10:00"></div></div>
      <div class="pp-dois"><div class="field"><label for="ev-local">Local</label><input class="input" id="ev-local" maxlength="80" value="Tatame principal"></div>
        <div class="field"><label for="ev-vagas">Vagas</label><input class="input" type="number" min="1" max="1000" step="1" id="ev-vagas" value="30"></div></div>
      <div class="field"><label for="ev-desc">Descrição <small class="muted">opcional</small></label><textarea class="input" id="ev-desc" rows="3" maxlength="300"></textarea></div>
      <p class="aviso" id="ev-erro" hidden></p>
      <div class="acoes"><button class="btn ghost" id="ev-x">Cancelar</button><button class="btn" id="ev-ok">Enviar</button></div>`;
    const v = id => el.querySelector(id).value.trim(), erro = m => { const x = el.querySelector("#ev-erro"); x.textContent = m; x.hidden = false; };
    el.querySelector("#ev-x").onclick = fechar;
    el.querySelector("#ev-ok").onclick = async () => {
      const titulo = v("#ev-tit"), data = v("#ev-data"), hora = v("#ev-hora"), vagas = Number(v("#ev-vagas"));
      if (titulo.length < 3) return erro("Dê um nome ao evento.");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || data < hoje) return erro("Escolha a data (de hoje em diante).");
      if (!/^\d{2}:\d{2}$/.test(hora)) return erro("Escolha a hora.");
      if (!Number.isInteger(vagas) || vagas < 1 || vagas > 1000) return erro("Informe as vagas (1 a 1.000).");
      const botao = el.querySelector("#ev-ok"); botao.disabled = true;
      try {
        await ctx.nuvem.enviarEvento({ professorId: e.eu.id, titulo, tipo: v("#ev-tipo"), publico: v("#ev-pub"), data, hora, local: v("#ev-local"), vagas, descricao: v("#ev-desc") });
        fechar(); toast("Evento enviado para a academia");
      } catch (err) { console.error(err); botao.disabled = false; erro("Não consegui enviar. Confira a internet e tente de novo."); }
    };
  });
}

export default {
  menu: "perfil",
  vivo: true,
  montar(el, _p, ctx) {
    const e = ctx.estado, lista = e.equipe?.eventos || [], enviados = (e.meusEventos || []).slice().sort((x, y) => String(x.data).localeCompare(String(y.data)));
    const nomeProf = id => (id ? e.nomeProfessor(id) : "");
    // "Vou participar": o pedido enviado vale até o painel juntar; depois, vale a lista do evento.
    const pedido = id => (e.participacoes || []).find(x => x.eventoId === id);
    const vou = x => { const p = pedido(x.id); return p ? p.quer : (x.professores || []).includes(e.eu.id); };
    const participacao = x => {
      const p = pedido(x.id), sim = vou(x), outros = (x.professores || []).filter(id => id !== e.eu.id).map(nomeProf).filter(Boolean);
      return `<div class="pp-ev-part">
          <button class="btn peq${sim ? " pp-vou" : " ghost"}" data-vou="${esc(x.id)}" data-quer="${sim ? "0" : "1"}">${sim ? "✓ Vou participar" : "Vou participar"}</button>
          <small>${p ? "Aguardando o painel confirmar" : sim ? "Toque de novo se não for mais" : ""}${outros.length ? `${p || sim ? " · " : ""}Também vão: ${esc(outros.map(n => "prof. " + n).join(", "))}` : ""}</small></div>`;
    };
    el.innerHTML = `<a class="pp-voltar" href="#perfil">‹ Perfil</a>
      <div class="pp-cab-tela"><h2 class="pp-titulo">Eventos</h2><button class="btn peq" id="ev-novo">+ Novo evento</button></div>
      ${enviados.length ? `<h3 class="pp-sec">Enviados por você</h3>${enviados.map(x => `<div class="card pp-evento enviado">
          <div class="pp-ev-data"><b>${esc(String(x.data).slice(8))}</b><small>${esc(dataCurta(x.data).slice(0, 3))}</small></div>
          <div class="pp-ev-info"><b>${esc(x.titulo)}</b><small>${esc(x.tipo)} · ${horaTexto(x.hora)}${x.local ? ` · ${esc(x.local)}` : ""}</small><small class="pp-ev-espera">Aguardando o painel da academia</small></div>
          <button class="btn ghost peq" data-cancelar="${esc(x.id)}">Cancelar</button></div>`).join("")}` : ""}
      <h3 class="pp-sec">Próximos eventos</h3>
      ${lista.length ? lista.map(x => `<div class="card pp-evento">
          <div class="pp-ev-data"><b>${esc(x.data.slice(8))}</b><small>${esc(dataCurta(x.data).slice(0, 3))}</small></div>
          <div class="pp-ev-info"><b>${esc(x.titulo)}</b><small>${esc(x.tipo)} · ${esc(nomePublico(x.publico))} · ${esc(dataCurta(x.data))} · ${horaTexto(x.hora)}${x.local ? ` · ${esc(x.local)}` : ""}</small>
            ${x.descricao ? `<small>${esc(x.descricao)}</small>` : ""}
            <small class="muted">${x.ocupadas} de ${x.vagas} vagas${nomeProf(x.criadoPor) ? ` · criado pelo prof. ${esc(nomeProf(x.criadoPor))}` : ""}</small>
            ${participacao(x)}</div></div>`).join("")
      : '<p class="muted pp-vazio">Nenhum evento marcado. Toque em "Novo evento" para cadastrar um.</p>'}`;
    el.querySelector("#ev-novo").onclick = () => novoEvento(ctx);
    el.querySelectorAll("[data-vou]").forEach(b => b.onclick = async () => {
      const quer = b.dataset.quer === "1";
      b.disabled = true;
      try { await ctx.nuvem.participarEvento(e.eu.id, b.dataset.vou, quer); toast(quer ? "Presença enviada para a academia" : "Avisamos a academia que você não vai"); }
      catch (err) { console.error(err); b.disabled = false; toast("Não consegui enviar. Confira a internet."); }
    });
    el.querySelectorAll("[data-cancelar]").forEach(b => b.onclick = async () => {
      if (!await perguntar("Cancelar o envio?", "O evento não vai para a academia.", "Cancelar envio", "Voltar")) return;
      try { await ctx.nuvem.cancelarEvento(b.dataset.cancelar); toast("Envio cancelado"); }
      catch (err) { console.error(err); toast("Não deu para cancelar: talvez o painel já tenha juntado o evento."); }
    });
  }
};
