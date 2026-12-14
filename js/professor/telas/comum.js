// Pedaços usados nas telas do /professor: tema da aula (grade GB), cartão da aula, passar/pegar aula e assunto extra.
import { temaDaAula } from "../../logica/tema.js";
import { secoesDaAula } from "../../logica/folha.js";
import { naHoraDaAula } from "../../logica/portal-professor.js";
import { esc, abrirFolha, perguntar, toast, dataCurta, horaTexto, temaCurto, posicaoDoTema } from "../../aluno/ui/util.js";

export const ETIQUETAS = { primeira: "Primeira aula", graduar: "Pronto p/ graduar", sumido: "Sumido", aniversario: "Aniversário" };
export const etiquetasHTML = lista => (lista || []).filter(x => ETIQUETAS[x]).map(x => `<span class="pp-etq ${x}">${ETIQUETAS[x]}</span>`).join("");

// Temas da aula pela grade da GB (cronograma + âncoras do espelho da equipe).
export const temasDe = (e, aula) => temaDaAula({ cronograma: e.equipe?.cronograma || [], config: { ancoras: e.equipe?.ancoras || [] } }, aula.turma, aula.data);
export const programaTexto = p => (p === "GB1+GB2" ? "GB1 + GB2" : p || "Turma");

export function legendaDaAula(e, aula) {
  const temas = temasDe(e, aula), sem = temas[0]?.semana;
  const prof = e.nomeProfessor(aula.professorId) || e.eu.nome;
  return [programaTexto(aula.programa), horaTexto(aula.horario), sem ? `sem. ${sem}` : "", prof ? `Prof. ${prof}` : ""].filter(Boolean).join(" · ");
}

// O plano que o professor fez para esta aula vem na frente; a grade da GB fica guardada embaixo (abre ao tocar).
export function temasHTML(e, aula) {
  const plano = e.planoDoDia?.(aula.id), gb = gradeHTML(e, aula);
  if (!plano) return gb;
  return `<div class="pp-plano"><small>Plano do professor para esta aula</small>${plano.tema ? `<b class="pp-tema-tit">${esc(plano.tema)}</b>` : ""}
    ${plano.tecnicas.length ? `<ol class="pp-tecs">${plano.tecnicas.map(x => `<li><span>${esc(x)}</span></li>`).join("")}</ol>` : ""}</div>
    <details class="pp-gb"><summary>Ver o que a grade da GB manda</summary>${gb}</details>`;
}

function gradeHTML(e, aula) {
  const temas = temasDe(e, aula);
  if (!temas.length) return aula.categoria === "kids" ? '<p class="muted pp-tema">Aula kids (sem tema da grade GB1/GB2).</p>' : '<p class="muted pp-tema">Tema ainda não cadastrado no cronograma.</p>';
  const varias = temas.length > 1;
  // Como a folha da GB: programa, semana, aula e posição; o tema; e as técnicas da aula, na ordem.
  return `<ul class="pp-temas">${temas.map(t => {
    const rot = [t.programa, varias ? "" : `semana ${t.semana}`, `Aula ${t.aula}`, posicaoDoTema(t.tema)].filter(Boolean).join(" · ");
    const { secoes, extras } = secoesDaAula(t);
    const num = x => (x.numero ? `<span class="pp-num">${String(x.numero).padStart(2, "0")}</span>` : "");
    return `<li><small>${esc(rot)}</small><b class="pp-tema-tit">${esc(temaCurto(t.tema))}</b>
      ${secoes.map(s => `<div class="pp-secao"><span class="pp-secao-tit">${esc(s.titulo)}${s.sub ? ` <i>${esc(s.sub)}</i>` : ""}</span>
        ${s.tecnicas.length ? `<ol class="pp-tecs${s.tecnicas.some(x => x.numero) ? " numerada" : ""}">${s.tecnicas.map(x => `<li>${num(x)}<span>${esc(x.nome)}</span></li>`).join("")}</ol>` : ""}</div>`).join("")}
      ${extras.length ? `<dl class="pp-extras">${extras.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>` : ""}</li>`;
  }).join("")}</ul>`;
}

// Título da aula: o plano do professor, se ele trocou; senão os temas da grade GB (só o nome, sem as técnicas).
export function tituloDaAula(e, a) {
  const plano = e.planoDoDia?.(a.id);
  if (plano?.tema) return plano.tema;
  const temas = temasDe(e, a).map(t => temaCurto(t.tema)).filter(Boolean);
  return temas.length ? temas.join(" · ") : a.categoria === "kids" ? "Aula kids" : "Tema a definir";
}

export const agoraHHMM = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };

// Card da aula (Início e Agenda): "Aula" + horário grande, programa, título, e Abrir aula / Cronômetro.
// Na hora da aula (15 min antes até o fim) vira "Iniciar aula" e libera o cronômetro; fora disso ele fica cinza.
// destaque: horário em vermelho (a próxima). passou: texto apagado. info: linha extra (presentes, avaliações).
export function cardDaAula(e, a, { hoje, agora, destaque = false, passou = false, info = "", rotulo = "" }) {
  const link = `#aula/${encodeURIComponent(a.turmaId)}/${a.data}`, naHora = naHoraDaAula(a, hoje, agora), assunto = e.assunto(a.id);
  return `<section class="card pp-vem${destaque ? " on" : ""}${passou ? " passou" : ""}">
      <a class="pp-vem-topo" href="${link}">
        <span class="pp-vem-hora"><small>${esc(rotulo || (a.data === hoje ? "Aula" : dataCurta(a.data)))}</small><b>${horaTexto(a.horario)}</b></span>
        <span class="pp-vem-tit"><span class="pp-prog ${a.categoria === "kids" ? "kids" : ""}">${esc(programaTexto(a.programa))}</span><b>${esc(tituloDaAula(e, a))}</b>${assunto ? `<small>Assunto extra: ${esc(assunto)}</small>` : ""}${info ? `<small>${info}</small>` : ""}</span>
      </a>
      <div class="pp-acoes"><a class="btn" href="${link}">${naHora ? "Iniciar aula" : "Abrir aula"}</a>${naHora
        ? `<a class="btn ghost" href="#cronometro/${encodeURIComponent(a.turmaId)}/${a.data}">Cronômetro</a>`
        : '<span class="btn ghost pp-off" aria-disabled="true" title="Libera no horário da aula">Cronômetro</span>'}</div>
    </section>`;
}

// Opções de uma aula para organizar (Agenda e tela da aula): editar o conteúdo, assunto extra e passar.
export function opcoesDaAula(ctx, aula) {
  abrirFolha((f, fechar) => {
    f.innerHTML = `<h3>Opções da aula</h3><div class="pp-menu">
      <button data-o="editar"><b>Editar aula</b><small>Trocar o tema e as técnicas só desta aula</small></button>
      <button data-o="assunto"><b>Assunto extra</b><small>Um aviso ou assunto a mais para a turma</small></button>
      <button data-o="passar"><b>Passar aula</b><small>Para outro professor ou deixar em aberto</small></button></div>`;
    f.querySelectorAll("[data-o]").forEach(b => b.onclick = () => {
      fechar();
      if (b.dataset.o === "editar") editarAula(ctx, aula);
      if (b.dataset.o === "assunto") assuntoExtra(ctx, aula);
      if (b.dataset.o === "passar") passarAula(ctx, aula, () => ctx.irPara("agenda"));
    });
  });
}

export function cabAula(aula) {
  return `<div class="pp-cab-aula"><b>${esc(dataCurta(aula.data))} · ${horaTexto(aula.horario)}</b><span class="pp-prog ${aula.categoria === "kids" ? "kids" : ""}">${esc(programaTexto(aula.programa))}</span></div>`;
}

// Passar a aula: para um professor habilitado ou deixar em aberto. Vale na hora.
export function passarAula(ctx, aula, depois) {
  const e = ctx.estado, n = ctx.nuvem;
  const opcoes = e.habilitadosPara(aula.turma);
  abrirFolha((el, fechar) => {
    el.innerHTML = `<h3>Passar a aula</h3><p class="muted" style="margin:0">${esc(dataCurta(aula.data))} · ${horaTexto(aula.horario)} · ${esc(programaTexto(aula.programa))}</p>
      <div class="pp-opcoes">${opcoes.map(p => `<button class="pp-opcao" data-para="${esc(p.id)}">${esc(p.nome)}</button>`).join("")}
      <button class="pp-opcao aberta" data-para="">Deixar em aberto</button></div>
      ${opcoes.length ? "" : '<p class="muted" style="margin:0">Nenhum outro professor está habilitado para este programa.</p>'}
      <button class="btn ghost" id="pp-cancelar">Cancelar</button>`;
    el.querySelector("#pp-cancelar").onclick = fechar;
    el.querySelectorAll("[data-para]").forEach(b => b.onclick = async () => {
      const para = b.dataset.para || null, nome = para ? e.nomeProfessor(para) : "";
      fechar();
      if (!await perguntar(para ? `Passar a aula para ${nome}?` : "Deixar a aula em aberto?",
        para ? "A troca vale na hora e aparece para a recepção." : "Ela fica em aberto para outro professor pegar, e a recepção é avisada.", "Confirmar", "Cancelar")) return;
      try { await n.gravarTroca({ turmaId: aula.turmaId, data: aula.data, de: e.eu.id, para }); toast(para ? `Aula passada para ${nome}` : "Aula deixada em aberto"); depois?.(); }
      catch (err) { console.error(err); toast("Não consegui passar a aula. Confira a internet e tente de novo."); }
    });
  });
}

export async function pegarAula(ctx, aula, depois) {
  const e = ctx.estado, n = ctx.nuvem;
  if (!await perguntar("Pegar esta aula?", `${dataCurta(aula.data)} · ${String(aula.horario || "").replace(":", "h")} · ${programaTexto(aula.programa)}. Ela passa a ser sua na hora.`, "Pegar", "Cancelar")) return;
  try { await n.gravarTroca({ turmaId: aula.turmaId, data: aula.data, de: e.eu.id, para: e.eu.id }); toast("A aula é sua"); depois?.(); }
  catch (err) { console.error(err); toast("Não consegui pegar a aula. Talvez outro professor já tenha pegado."); }
}

// Assunto extra (até 200 letras): o que ele quer reforçar além da grade.
export function assuntoExtra(ctx, aula) {
  const e = ctx.estado, n = ctx.nuvem;
  abrirFolha((el, fechar) => {
    el.innerHTML = `<h3>Assunto extra</h3><p class="muted" style="margin:0">Além do tema da grade, o que você quer trabalhar nesta aula?</p>
      <textarea class="input" id="pp-assunto" maxlength="200" placeholder="Ex.: saída de montada com upa">${esc(e.assunto(aula.id))}</textarea>
      <small class="muted" id="pp-cont"></small>
      <div class="acoes"><button class="btn ghost" id="pp-cancelar">Cancelar</button><button class="btn" id="pp-salvar">Salvar</button></div>`;
    const ta = el.querySelector("#pp-assunto"), cont = el.querySelector("#pp-cont");
    const contar = () => { cont.textContent = `${ta.value.length}/200`; };
    ta.oninput = contar; contar();
    el.querySelector("#pp-cancelar").onclick = fechar;
    el.querySelector("#pp-salvar").onclick = async () => {
      // Vazio e sem assunto antes: nada a apagar (o banco recusa apagar o que não existe).
      if (!ta.value.trim() && !e.assunto(aula.id)) { fechar(); return; }
      try { await n.gravarAssunto({ turmaId: aula.turmaId, data: aula.data, professorId: e.eu.id, texto: ta.value, ...(e.planoDoDia(aula.id) || {}) }); fechar(); toast(ta.value.trim() ? "Assunto salvo" : "Assunto removido"); }
      catch (err) { console.error(err); toast("Não consegui salvar. Confira a internet."); }
    };
  });
}

// Editar aula: o professor troca o conteúdo da grade só nesta aula (tema + até 10 técnicas).
// Começa com o que a grade da GB manda; "Voltar para a grade da GB" apaga o plano dele.
export function editarAula(ctx, aula) {
  const e = ctx.estado, n = ctx.nuvem, plano = e.planoDoDia(aula.id);
  const gb = temasDe(e, aula);
  const tema = plano ? plano.tema : [...new Set(gb.map(t => temaCurto(t.tema)))].join(" / ");
  const tecnicas = plano ? plano.tecnicas : gb.flatMap(t => (t.tecnicas || []).map(x => x.nome)).slice(0, 10);
  abrirFolha((el, fechar) => {
    el.innerHTML = `<h3>Editar aula</h3><p class="muted" style="margin:0">${esc(dataCurta(aula.data))} · ${horaTexto(aula.horario)} · ${esc(programaTexto(aula.programa))}. Vale só para esta aula; a grade da GB continua igual.</p>
      <div class="field"><label for="pp-tema">Tema da aula</label><input class="input" id="pp-tema" maxlength="120" value="${esc(tema)}" placeholder="Ex.: Raspagens da guarda fechada"></div>
      <div class="field"><label for="pp-tecs">Técnicas (uma por linha, até 10)</label><textarea class="input" id="pp-tecs" rows="6" placeholder="Ex.: Raspagem de tesoura">${esc(tecnicas.join("\n"))}</textarea></div>
      <p class="aviso" id="pp-erro" hidden></p>
      ${plano ? '<button class="btn ghost" id="pp-gb">Voltar para a grade da GB</button>' : ""}
      <div class="acoes"><button class="btn ghost" id="pp-cancelar">Cancelar</button><button class="btn" id="pp-salvar">Salvar</button></div>`;
    const gravar = async (novo, msg) => {
      try { await n.gravarAssunto({ turmaId: aula.turmaId, data: aula.data, professorId: e.eu.id, texto: e.assunto(aula.id), ...novo }); fechar(); toast(msg); }
      catch (err) { console.error(err); toast("Não consegui salvar. Confira a internet."); }
    };
    el.querySelector("#pp-cancelar").onclick = fechar;
    el.querySelector("#pp-gb")?.addEventListener("click", () => gravar({ tema: "", tecnicas: [] }, "A aula volta a seguir a grade da GB"));
    el.querySelector("#pp-salvar").onclick = () => {
      const tm = el.querySelector("#pp-tema").value.trim();
      const tecs = el.querySelector("#pp-tecs").value.split("\n").map(x => x.trim()).filter(Boolean);
      const erro = el.querySelector("#pp-erro");
      if (!tm && !tecs.length) { erro.textContent = "Escreva o tema ou pelo menos uma técnica."; erro.hidden = false; return; }
      if (tecs.length > 10) { erro.textContent = "No máximo 10 técnicas."; erro.hidden = false; return; }
      gravar({ tema: tm, tecnicas: tecs }, "Aula editada");
    };
  });
}
