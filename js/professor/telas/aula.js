// Aula (#aula/turmaId/data): temas, assunto extra, alunos com etiquetas e a foto da aula.
// Sem foto: tira a foto e confere a presença (mesma análise do painel). Com foto: mostra e compartilha.
import { esc, toast, fotoSegura, iniciais, abrirFolha, dataCurta, horaTexto } from "../../aluno/ui/util.js";
import { comprimirImagem } from "../../foto.js";
import { fonteDoProfessor } from "../../logica/fonte-foto.js";
import { diaSemana, hojeISO, diasEntre } from "../../logica/datas.js";
import { feedbackHTML } from "./feedback.js";
import { naHoraDaAula } from "../../logica/portal-professor.js";
import { listaDaChamada, marcadosIniciais, filtrarPorNome, resumoDaChamada, envioDaChamada, momentoDaAula, fiqueDeOlho } from "../../logica/aula-andamento.js";
import { miniFaixa } from "../../aluno/ui/faixa.js";
import { relogioAula, mmss } from "../../logica/cronometro.js";
const agoraHHMM = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
import { cabAula, temasHTML, tituloDaAula, etiquetasHTML, legendaDaAula, assuntoExtra, editarAula, passarAula, opcoesDaAula, programaTexto } from "./comum.js";

// Chamada por toque guardada no aparelho até "Finalizar aula" (só as aulas de hoje ficam).
const CHAVE_CHAMADA = "gb-professor:chamada";
function lerChamadas() { try { return JSON.parse(localStorage.getItem(CHAVE_CHAMADA)) || {}; } catch { return {}; } }
function gravarChamada(id, dados) {
  const hoje = hojeISO(), todas = Object.fromEntries(Object.entries(lerChamadas()).filter(([k]) => k.endsWith(`_${hoje}`)));
  todas[id] = dados;
  try { localStorage.setItem(CHAVE_CHAMADA, JSON.stringify(todas)); } catch { /* sem espaço: fica só na tela */ }
}
// Topo da aula (futura ou que já passou): cartão vermelho do sistema com quem dá, o programa, o horário grande
// e o dia com o término e quanto falta.
function heroDaAula(e, aula, minha, momento, iniciar = false) {
  const [h, m] = String(aula.horario).split(":").map(Number), t = h * 60 + (m || 0) + (Number(aula.turma?.duracaoMin) || 60);
  const fim = `${String(Math.floor(t / 60) % 24).padStart(2, "0")}h${String(t % 60).padStart(2, "0")}`;
  const dias = diasEntre(hojeISO(), aula.data);
  const quando = momento === "passou" ? "aula dada" : dias === 0 ? "hoje" : dias === 1 ? "amanhã" : `em ${dias} dias`;
  const quem = minha ? "Aula sua" : aula.professorId ? `Professor ${e.nomeProfessor(aula.professorId)}` : "Aula em aberto";
  return `<section class="prog pp-aula-hero${momento === "passou" ? " passou" : ""}">
      <div class="pp-hero-topo"><small>${esc(quem)}</small><span class="pp-prog">${esc(programaTexto(aula.programa))}</span></div>
      <b class="pp-hero-hora">${horaTexto(aula.horario)}</b>
      <span class="pp-hero-sub">${esc(dataCurta(aula.data))} · até ${fim} · ${quando}</span>
      ${iniciar ? '<button class="pp-iniciar" id="pp-iniciar">Iniciar aula</button>' : ""}
    </section>`;
}

// Fique de olho: quem é de costume no horário e está para graduar, faz aniversário ou sumiu.
const olhoHTML = lista => lista.length ? `<h3 class="pp-sec">Fique de olho</h3><div class="pp-lista">${lista.map(a => `<div class="pp-aluno">
    <span class="pp-av">${esc(iniciais(a.nome))}</span><div><b>${esc(a.nome)}</b><small class="pp-olho">${esc(a.motivo)}</small></div></div>`).join("")}</div>` : "";
const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

const CAMERA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';

// A aula da agenda dele, uma em aberto ou qualquer turma da academia nesse dia.
export function acharAula(e, turmaId, data) {
  const id = `${turmaId}_${data}`;
  const a = e.minhasAulas.find(x => x.id === id) || e.abertas.find(x => x.id === id);
  if (a) return a;
  const t = e.equipe?.turmas?.[turmaId];
  if (!t || !/^\d{4}-\d{2}-\d{2}$/.test(data || "") || Number(t.diaSemana) !== diaSemana(data)) return null;
  return { id, turmaId, data, horario: t.horario, programa: t.programa, categoria: t.categoria || "adulto", turma: { id: turmaId, ...t },
    professorId: e.dono(turmaId, data), professorDaTurma: t.professorId || null };
}

// Data URL → Blob sem fetch (a CSP do site não deixa fetch em data:).
function blobDaFoto(foto) {
  const bin = atob(foto.slice(foto.indexOf(",") + 1)), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: "image/jpeg" });
}

async function compartilhar(foto, texto, nome) {
  const blob = blobDaFoto(foto);
  const arq = new File([blob], nome, { type: "image/jpeg" });
  if (navigator.canShare?.({ files: [arq] })) {
    try { await navigator.share({ files: [arq], text: texto }); } catch (err) { if (err?.name !== "AbortError") toast("Não deu para compartilhar."); }
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = nome;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast("Foto baixada. Agora é só postar no grupo.");
}

// Check-ins do celular por aula, guardados enquanto o app está aberto (a tela redesenha quando os dados mudam).
const checkinsVistos = new Map();

// Foto da turma: comprime, lê os rostos e abre a mesma análise do painel. depois(reg) quando a foto é guardada;
// fechou(), ao sair da análise.
async function analisarFoto(ctx, aula, arq, { depois = () => {}, fechou = () => {} } = {}) {
  const e = ctx.estado, n = ctx.nuvem;
  if (!arq) return;
  if (!arq.type.startsWith("image/")) { toast("Escolha um arquivo de imagem"); return; }
  toast("Preparando a foto…");
  let analise, guardar, rostos;
  try {
    analise = (await comprimirImagem(arq, 2560, 3_000_000)).dados;
    guardar = (await comprimirImagem(arq, 1280, 220 * 1024)).dados;
  } catch { toast("Não deu para ler essa imagem"); return; }
  try { rostos = await n.lerRostos(); } catch (err) { console.error(err); rostos = new Map(); }
  const { abrirAnalise } = await import("../../ui/analise-foto.js");
  const fonte = fonteDoProfessor(e, aula.turma, aula.data, { rostos, enviarPresenca: n.enviarPresenca, salvarFotoAula: n.salvarFotoAula, salvarRosto: n.salvarRosto });
  abrirAnalise(fonte, aula.turma, aula.data, analise, fechou, { guardar, aoGuardar: depois });
}
const prepararRostos = () => import("../../rostos.js").then(m => m.prepararReconhecimento()).catch(() => {});
const GALERIA = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M20 16l-5-5-7 8"/></svg>';
// Foto da aula: tirar na hora (câmera) ou escolher da galeria (foto do próprio celular ou que alguém mandou).
function botoesFoto(texto, ghost) {
  return `<div class="pp-foto-bts"><label class="btn${ghost ? " ghost" : ""} pp-camera">${CAMERA}<span>${texto}</span><input type="file" accept="image/*" capture="environment" class="pp-arq" hidden></label>
    <label class="btn ghost pp-camera">${GALERIA}<span>Escolher da galeria</span><input type="file" accept="image/*" class="pp-arq" hidden></label></div>`;
}
function ligarFoto(raiz, aoEscolher) {
  import("../../rostos.js").then(m => m.prepararSeJaUsado()).catch(() => {});
  raiz.querySelectorAll(".pp-arq").forEach(i => {
    i.onclick = prepararRostos;
    i.onchange = ev => { const arq = ev.target.files?.[0]; ev.target.value = ""; aoEscolher(arq); };
  });
}

// Aula iniciada: o relógio do que já passou (início e término), as lutas no cronômetro, a chamada por toque com
// quem fez check-in já marcado, a foto da turma e Finalizar aula (resumo + envio). Conteúdo fica em Opções.
function montarAndamento(el, ctx, aula, salva) {
  const e = ctx.estado, n = ctx.nuvem, hoje = hojeISO();
  let checkins = checkinsVistos.get(aula.id) || [];
  const desmarcados = new Set(salva?.desmarcados || []);
  const juntar = () => new Set([...(salva?.marcados || []), ...marcadosIniciais(e, aula, checkins)].filter(id => !desmarcados.has(id)));
  let lista = listaDaChamada(e, aula, checkins), marcados = juntar();
  const olho = new Map(fiqueDeOlho(e, aula, hoje).map(a => [a.id, a.motivo]));
  const guardar = () => gravarChamada(aula.id, { iniciada: true, finalizada: false, marcados: [...marcados], desmarcados: [...desmarcados] });
  guardar();
  let termo = "";
  const duracaoMin = Number(aula.turma?.duracaoMin) || 60;
  const r0 = relogioAula({ data: aula.data, horario: aula.horario, duracaoMin }, Date.now());
  const linha = a => `<button class="pp-cham${marcados.has(a.id) ? " on" : ""}" data-id="${esc(a.id)}" aria-pressed="${marcados.has(a.id)}">
      <span class="pp-av">${marcados.has(a.id) ? CHECK : esc(iniciais(a.nome))}</span>
      <span class="pp-cham-nome"><b>${esc(a.nome)}</b><span class="pp-etqs">${miniFaixa(a.faixa, a.categoria === "kids")}${a.checkin ? '<span class="pp-ck">fez check-in</span>' : ""}${etiquetasHTML(a.etiquetas)}</span>
      ${olho.has(a.id) && !a.etiquetas.length ? `<small class="pp-olho">${esc(olho.get(a.id))}</small>` : ""}</span></button>`;
  el.innerHTML = `<div class="pp-aula-top"><a class="pp-voltar" href="#inicio">‹ Voltar</a><button class="pp-opcoes" id="pp-opcoes">Opções</button></div>
    <section class="prog pp-viva" aria-label="Relógio da aula">
      <div class="pp-hero-topo"><small id="pp-viva-rot">Aula em andamento</small><span class="pp-prog">${esc(programaTexto(aula.programa))}</span></div>
      <span class="pp-viva-dig" id="pp-dec">00:00</span>
      <span class="pp-viva-sub" id="pp-dec-sub"></span>
      <div class="pp-viva-barra"><i id="pp-barra"></i></div>
      <div class="pp-viva-hr"><span><b>${r0.inicio.replace(":", "h")}</b>início</span><span><b>${r0.termino.replace(":", "h")}</b>término</span></div>
    </section>
    <a class="btn pp-lutas" href="#cronometro/${encodeURIComponent(aula.turmaId)}/${aula.data}/lutas">Começar as lutas</a>
    <div class="pp-cham-cab"><h3 class="pp-sec">Chamada</h3><span id="pp-conta"></span></div>
    ${botoesFoto("Tirar a foto da turma", true)}
    <input class="pp-busca" id="pp-busca" type="search" placeholder="Buscar aluno" autocomplete="off" aria-label="Buscar aluno pelo nome">
    <div class="pp-lista" id="pp-cham"></div>
    <p class="muted pp-vazio" id="pp-cham-vazio" hidden></p>
    <div class="pp-rodape"><button class="btn" id="pp-finalizar">Finalizar aula</button></div>`;
  const $l = el.querySelector("#pp-cham"), $v = el.querySelector("#pp-cham-vazio"), $c = el.querySelector("#pp-conta");
  const pintar = () => {
    const vis = filtrarPorNome(lista, termo);
    $l.innerHTML = vis.map(linha).join(""); $l.hidden = !vis.length;
    $v.hidden = !!vis.length; $v.textContent = lista.length ? "Ninguém com esse nome." : "Nenhum aluno desta categoria no seu espelho.";
    $c.textContent = `${lista.filter(a => marcados.has(a.id)).length} de ${lista.length}`;
  };
  pintar();
  $l.addEventListener("click", ev => {
    const b = ev.target.closest("[data-id]"); if (!b) return;
    const id = b.dataset.id;
    if (marcados.has(id)) { marcados.delete(id); desmarcados.add(id); } else { marcados.add(id); desmarcados.delete(id); }
    guardar(); pintar();
  });
  el.querySelector("#pp-busca").addEventListener("input", ev => { termo = ev.target.value; pintar(); });
  ligarFoto(el, arq => analisarFoto(ctx, aula, arq, { fechou: () => ctx.irPara("aula", aula.turmaId, aula.data) }));

  // Check-ins ao vivo; sem a regra publicada (ou sem rede) a chamada segue sem eles.
  let parar = () => {};
  try {
    parar = n.ouvirCheckinsDaAula(aula.turmaId, aula.data, ids => {
      checkinsVistos.set(aula.id, ids);
      const novos = ids.filter(id => !checkins.includes(id));
      checkins = ids;
      lista = listaDaChamada(e, aula, checkins);
      for (const id of novos) if (!desmarcados.has(id)) marcados.add(id);
      if (novos.length) guardar();
      pintar();
    }, err => console.warn("check-ins da aula indisponíveis", err?.code || err));
  } catch (err) { console.warn(err); }
  const relogio = () => {
    const r = relogioAula({ data: aula.data, horario: aula.horario, duracaoMin }, Date.now());
    const $d = el.querySelector("#pp-dec"); if (!$d) return;
    $d.textContent = mmss(r.decorridoMs);
    el.querySelector("#pp-viva-rot").textContent = r.situacao === "acabou" ? "Aula encerrada" : r.situacao === "antes" ? "Aula iniciada" : "Aula em andamento";
    const m = Math.ceil(r.restanteMs / 60000);
    el.querySelector("#pp-dec-sub").textContent = r.situacao === "antes" ? `começa às ${r.inicio.replace(":", "h")}`
      : r.situacao === "acabou" ? `terminou às ${r.termino.replace(":", "h")}` : `de aula · falta${m === 1 ? "" : "m"} ${m} min`;
    el.querySelector("#pp-barra").style.width = `${(r.fracao * 100).toFixed(1)}%`;
  };
  relogio();
  const timer = setInterval(relogio, 1000);
  const encerrar = () => { clearInterval(timer); parar(); };
  el.querySelector("#pp-opcoes").addEventListener("click", () => abrirFolha((f, fechar) => {
    const assunto = e.assunto(aula.id);
    f.innerHTML = `<h3>Opções da aula</h3><div class="pp-menu">
      <button data-o="conteudo"><b>Conteúdo da aula</b><small>${esc(tituloDaAula(e, aula))}</small></button>
      <button data-o="assunto"><b>Assunto extra</b><small>${assunto ? esc(assunto) : "Um aviso ou assunto a mais para a turma"}</small></button>
      <button data-o="sair"><b>Sair da chamada</b><small>Volta para a tela da aula; o que você marcou fica guardado</small></button></div>`;
    f.querySelectorAll("[data-o]").forEach(b => b.onclick = () => {
      fechar();
      if (b.dataset.o === "conteudo") abrirFolha((g, fecharG) => {
        g.innerHTML = `<h3>Conteúdo da aula</h3><div class="pp-conteudo-aberto">${temasHTML(e, aula)}</div>
          ${assunto ? `<p class="pp-assunto"><b>Assunto extra:</b> ${esc(assunto)}</p>` : ""}<button class="btn ghost" data-x>Fechar</button>`;
        g.querySelector("[data-x]").onclick = fecharG;
      });
      if (b.dataset.o === "assunto") assuntoExtra(ctx, aula);
      if (b.dataset.o === "sair") { encerrar(); gravarChamada(aula.id, { iniciada: false, finalizada: true, marcados: [...marcados], desmarcados: [...desmarcados] }); ctx.irPara("aula", aula.turmaId, aula.data); }
    });
  }));
  el.querySelector("#pp-finalizar").addEventListener("click", () => {
    const r = resumoDaChamada(lista, marcados);
    abrirFolha((f, fechar) => {
      f.innerHTML = `<h3>Finalizar aula</h3>
        <div class="pp-res"><div><b>${r.presentes}</b><small>${r.presentes === 1 ? "presente" : "presentes"}</small></div><div><b>${r.total}</b><small>na lista</small></div></div>
        <p class="pp-res-tema"><small>Conteúdo</small>${esc(tituloDaAula(e, aula))}</p>
        ${r.graduar.length ? `<p class="pp-res-linha"><small>Perto de graduar</small>${esc(r.graduar.join(", "))}</p>` : ""}
        ${r.aniversario.length ? `<p class="pp-res-linha"><small>Aniversário na semana</small>${esc(r.aniversario.join(", "))}</p>` : ""}
        ${r.presentes ? "" : '<p class="muted" style="margin:0">Ninguém marcado. Se finalizar assim, a aula fica sem presença.</p>'}
        <div class="acoes"><button class="btn ghost" data-r="0">Voltar</button><button class="btn" data-r="1">Enviar presença</button></div>`;
      f.querySelector('[data-r="0"]').onclick = fechar;
      f.querySelector('[data-r="1"]').onclick = async ev => {
        ev.target.disabled = true; ev.target.textContent = "Enviando…";
        try {
          await n.enviarPresenca(envioDaChamada(e, aula, marcados));
          gravarChamada(aula.id, { iniciada: false, finalizada: true, marcados: [...marcados], desmarcados: [...desmarcados] });
          fechar(); encerrar();
          toast(`Aula finalizada · ${r.presentes} ${r.presentes === 1 ? "presente" : "presentes"} enviados para a academia`);
          ctx.irPara("inicio");
        } catch (err) {
          console.error(err); ev.target.disabled = false; ev.target.textContent = "Enviar presença";
          toast("Não deu para enviar agora. A chamada continua guardada; tente de novo.");
        }
      };
    });
  });
  return encerrar;
}

export default {
  menu: null,
  vivo: true,
  montar(el, [turmaId, data], ctx) {
    const e = ctx.estado, n = ctx.nuvem, aula = acharAula(e, turmaId, data);
    if (!aula) { el.innerHTML = '<a class="pp-voltar" href="#inicio">‹ Início</a><p class="aviso">Aula não encontrada.</p>'; return; }
    const minha = aula.professorId === e.eu.id, assunto = e.assunto(aula.id);
    const presentes = new Set(e.presentes(aula.turmaId, aula.data));
    const daTurma = Object.entries(e.alunos).map(([id, a]) => ({ id, ...a })).filter(a => (a.categoria || "adulto") === (aula.categoria || "adulto"));
    const lista = daTurma.filter(a => presentes.has(a.id)).sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"));
    const aluno = a => `<div class="pp-aluno"><span class="pp-av">${esc(iniciais(a.nome))}</span><div><b>${esc(a.nome)}</b><span class="pp-etqs">${etiquetasHTML(a.etiquetas)}</span></div></div>`;
    // Aula futura é para organizar (conteúdo, assunto extra, professor). Foto, presença e fique de olho só
    // a partir do horário da aula. O conteúdo fica sempre aberto.
    const momento = momentoDaAula(aula, hojeISO(), agoraHHMM());
    const fb = e.espelho?.feedback?.[aula.id];
    // Aula em andamento: aula dele, hoje, no horário (ou chamada já começada e ainda não finalizada).
    const salva = lerChamadas()[aula.id] || null;
    const naHora = naHoraDaAula(aula, hojeISO(), agoraHHMM());
    // Aula iniciada: só depois do toque em "Iniciar aula" (aula dele, hoje, no horário); fica até Finalizar.
    const podeChamada = minha && !aula.turma?.livre && aula.data === hojeISO() && !salva?.finalizada;
    if (podeChamada && salva?.iniciada) return montarAndamento(el, ctx, aula, salva);
    const iniciar = podeChamada && naHora;
    el.innerHTML = `<div class="pp-aula-top"><a class="pp-voltar" href="#inicio">‹ Voltar</a>${minha && momento !== "futura" ? '<button class="pp-opcoes" id="pp-opcoes">Opções</button>' : ""}</div>
      ${heroDaAula(e, aula, minha, momento, iniciar)}
      ${momento === "futura" && minha ? `<div class="pp-org">
        <button data-org="editar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg><span>Editar aula</span></button>
        <button data-org="assunto"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/></svg><span>Assunto extra</span></button>
        <button data-org="passar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h14M13 7l5 5-5 5"/></svg><span>Passar aula</span></button></div>` : ""}
      ${aula.turma?.livre ? `<p class="pp-assunto"><b>Aula livre:</b> tire a foto e marque quem estava; fica registrado, mas não conta como presença.</p>` : ""}
      ${momento === "futura" ? "" : '<section class="card pp-foto" id="pp-foto"><p class="muted" style="margin:0">Procurando a foto da aula…</p></section>'}
      ${naHora && !iniciar ? `<a class="btn ghost" href="#cronometro/${encodeURIComponent(aula.turmaId)}/${aula.data}">Cronômetro</a>` : ""}
      ${assunto ? `<p class="pp-assunto"><b>Assunto extra:</b> ${esc(assunto)}</p>` : ""}
      <h3 class="pp-sec">Conteúdo da aula</h3>
      <section class="card pp-conteudo-aberto">${temasHTML(e, aula)}</section>
      ${momento === "futura" ? "" : `
      ${minha && fb ? feedbackHTML(e.espelho.feedback?.[aula.id]) : ""}
      <h3 class="pp-sec">Presentes (${lista.length})</h3>
      ${lista.length ? `<div class="pp-lista">${lista.map(aluno).join("")}</div>` : '<p class="muted pp-vazio">Ninguém com presença ainda. Tire a foto da aula.</p>'}
      ${minha && salva?.finalizada && aula.data === hojeISO() ? '<button class="btn ghost" id="pp-corrigir">Corrigir a chamada</button>' : ""}
      ${olhoHTML(fiqueDeOlho(e, aula, hojeISO()).filter(a => !presentes.has(a.id)))}`}`;
    el.querySelector("#pp-opcoes")?.addEventListener("click", () => opcoesDaAula(ctx, aula));
    el.querySelector("#pp-iniciar")?.addEventListener("click", () => {
      gravarChamada(aula.id, { iniciada: true, finalizada: false, marcados: [...(salva?.marcados || [])], desmarcados: [] });
      ctx.irPara("aula", aula.turmaId, aula.data);
    });
    el.querySelectorAll("[data-org]").forEach(b => b.onclick = () => {
      if (b.dataset.org === "editar") editarAula(ctx, aula);
      if (b.dataset.org === "assunto") assuntoExtra(ctx, aula);
      if (b.dataset.org === "passar") passarAula(ctx, aula, () => ctx.irPara("agenda"));
    });

    el.querySelector("#pp-corrigir")?.addEventListener("click", () => { gravarChamada(aula.id, { ...salva, finalizada: false, iniciada: true }); ctx.irPara("aula", turmaId, data); });

    let vivo = true;
    const $foto = el.querySelector("#pp-foto");
    if (!$foto) return () => { vivo = false; };
    const semFoto = () => {
      $foto.innerHTML = `<b>Foto da aula</b><p class="muted" style="margin:0">Tire a foto da turma ou escolha uma da galeria: o app reconhece os rostos, você confere e a presença vai para a academia.</p>
        ${botoesFoto("Tirar a foto", false)}`;
      ligarFoto($foto, arq => analisarFoto(ctx, aula, arq, { depois: reg => { if (vivo) comFoto(reg.foto); } }));
    };
    const comFoto = foto => {
      const segura = fotoSegura(foto);
      if (!segura) { semFoto(); return; }
      const texto = legendaDaAula(e, aula);
      $foto.innerHTML = `<b>Foto da aula</b><img class="pp-img" src="${segura}" alt="Foto da turma">
        <small class="muted">${esc(texto)}</small><button class="btn" id="pp-share">Compartilhar</button>`;
      $foto.querySelector("#pp-share").onclick = () => compartilhar(segura, texto, `aula-${aula.data}-${String(aula.horario || "").replace(":", "h")}.jpg`)
        .catch(err => { console.error(err); toast("Não deu para compartilhar."); });
    };
    n.fotoDaAula(aula.turmaId, aula.data).then(f => { if (vivo) (f?.foto ? comFoto(f.foto) : semFoto()); })
      .catch(err => { console.error(err); if (vivo) semFoto(); });
    return () => { vivo = false; };
  }
};
