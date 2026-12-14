// Cronômetro do professor (#cronometro/turmaId/data, ou #cronometro sem aula): quanto falta da aula, pela grade,
// e os rounds de luta com descanso, prepare-se e avisos sonoros. A sessão fica guardada no aparelho, então
// recarregar a página ou bloquear o celular não perde a contagem. Tela cheia para o celular deitado, tablet ou TV.
import { esc } from "../../aluno/ui/util.js";
import { cabAula, programaTexto } from "./comum.js";
import { acharAula } from "./aula.js";
import { novaSessao, estadoRounds, pausar, retomar, proximoRound, maisUmRound, sugestoes, relogioAula, mmss, totalRounds } from "../../logica/cronometro.js";

const CHAVE = "gb-professor:cronometro";
const PADRAO = { lutaS: 300, descansoS: 30, rounds: 3 };
const LIMITES = { lutaS: [60, 900, 30], descansoS: [0, 180, 15], rounds: [1, 20, 1] };

function ler() { try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch { return {}; } }
function gravar(g) { try { localStorage.setItem(CHAVE, JSON.stringify(g)); } catch { /* aparelho sem espaço: segue só na memória */ } }

const minSeg = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const duracaoTexto = s => { const m = Math.floor(s / 60), r = s % 60; return r ? `${m} min ${r} s` : `${m} min`; };

// Bipes curtos pelo próprio navegador (sem arquivo de som). Só tocam depois de um toque na tela (regra do iPhone).
function criarSom() {
  let ac = null;
  const som = {
    ligado: true,
    destravar() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume?.(); } catch { ac = null; } },
    bipe(freq = 880, dur = 0.18, quando = 0) {
      if (!som.ligado || !ac) return;
      const t = ac.currentTime + quando, o = ac.createOscillator(), g = ac.createGain();
      o.type = "square"; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
    },
    comeca() { som.bipe(988, 0.7); },
    termina() { [0, 0.28, 0.56].forEach(q => som.bipe(660, 0.2, q)); },
    tique() { som.bipe(520, 0.1); },
    aviso() { [0, 0.3].forEach(q => som.bipe(784, 0.18, q)); }
  };
  return som;
}

export default {
  menu: null,
  vivo: false,
  classe: "sem-menu cr-tela",
  montar(el, [turmaId, data, abrir], ctx) {
    const e = ctx.estado, aula = turmaId ? acharAula(e, turmaId, data) : null;
    if (turmaId && !aula) { el.innerHTML = '<a class="pp-voltar" href="#inicio">‹ Início</a><p class="aviso">Aula não encontrada.</p>'; return; }
    const chave = aula ? aula.id : "livre";
    const turma = aula ? (aula.turma || e.equipe?.turmas?.[aula.turmaId] || {}) : null;
    const salvo = ler();
    const g = salvo.chave === chave ? salvo : { chave, cfg: { ...PADRAO, ...(salvo.cfg || {}) }, sessao: null, extraMin: 0 };
    const som = criarSom(); som.ligado = salvo.som !== false;
    // Vindo de "Começar as lutas" na aula iniciada: abre direto nos rounds, e sair das lutas volta para a aula.
    const daAula = abrir === "lutas" && !!aula;
    let modo = g.sessao ? "rounds" : daAula ? "config" : aula ? "aula" : "config", ajustes = false, anterior = null, aulaAntes = null, trava = null, timer = null;
    const voltar = aula ? `#aula/${encodeURIComponent(aula.turmaId)}/${aula.data}` : "#inicio";
    const salvar = () => gravar({ ...g, som: som.ligado });
    const relogio = () => aula ? relogioAula({ data: aula.data, horario: aula.horario, duracaoMin: Number(turma.duracaoMin) || 60, extraMin: g.extraMin }, Date.now()) : null;

    const pedirTelaAcesa = async () => { try { if ("wakeLock" in navigator && document.visibilityState === "visible") trava = await navigator.wakeLock.request("screen"); } catch { trava = null; } };
    const aoVoltarParaTela = () => { if (document.visibilityState === "visible") { pedirTelaAcesa(); tique(); } };

    function desenhar() {
      const r = relogio();
      const topo = `<div class="cr-top"><a class="pp-voltar" href="${voltar}">‹ ${aula ? "Aula" : "Início"}</a>${modo === "rounds" ? '<button class="cr-ajustar" id="cr-ajustar" aria-expanded="false">Ajustar</button>' : ""}</div>
        ${aula ? cabAula(aula) : '<div class="pp-cab-aula"><b>Cronômetro livre</b></div>'}`;
      const ajustesHTML = `<div class="card cr-ajustes" id="cr-ajustes" hidden>
          ${aula ? '<button data-a="extra">+5 min de aula</button>' : ""}
          <button data-a="round">Mais um round</button>
          <button data-a="som">${som.ligado ? "Desligar o som" : "Ligar o som"}</button>
          <button data-a="parar" class="cr-parar">Parar as lutas</button></div>`;
      let corpo = "";
      if (modo === "aula") {
        corpo = `<section class="card cr-aula"><small id="cr-aula-rot">Falta da aula</small><span class="dig" id="cr-aula">--:--</span><p id="cr-aula-sub"></p>
            <div class="cr-barra"><i id="cr-aula-barra"></i></div>
            <div class="cr-hr"><span><b>${r.inicio}</b>início</span><span><b id="cr-termino">${r.termino}</b>término</span></div></section>
          <button class="btn" id="cr-lutas">Começar as lutas</button>
          <button class="btn ghost" id="cr-cheia">Tela cheia</button>`;
      } else if (modo === "config") {
        const c = g.cfg, restS = r && r.situacao === "andamento" ? Math.floor(r.restanteMs / 1000) : 30 * 60, sug = sugestoes(restS, c.descansoS);
        const passo = (k, rot, val) => `<div class="cr-step"><span>${rot}</span><button data-menos="${k}" aria-label="Diminuir ${rot.toLowerCase()}">−</button><b>${val}</b><button data-mais="${k}" aria-label="Aumentar ${rot.toLowerCase()}">+</button></div>`;
        corpo = `<section class="card cr-passos">${passo("lutaS", "Tempo de luta", minSeg(c.lutaS))}${passo("descansoS", "Descanso", minSeg(c.descansoS))}${passo("rounds", "Rounds", c.rounds)}</section>
          ${sug.length ? `<p class="cr-nota">${r && r.situacao === "andamento" ? `Faltam ${Math.floor(restS / 60)} min de aula. Cabe:` : "Sugestões:"}</p>
          <div class="cr-sug">${sug.map((s, i) => `<button data-sug="${i}" class="${s.rounds === c.rounds && s.lutaS === c.lutaS ? "on" : ""}"><b>${s.rounds} × ${s.lutaS / 60} min</b><small>${duracaoTexto(s.totalS)} no total</small></button>`).join("")}</div>` : ""}
          <p class="cr-nota">${Math.round(c.rounds * c.lutaS / 60 * 10) / 10} min lutando · ${duracaoTexto(Math.max(0, c.rounds - 1) * c.descansoS)} de descanso</p>
          ${r && r.situacao === "andamento" && totalRounds(c) * 1000 > r.restanteMs ? '<p class="cr-nota cr-alerta">Passa do horário da aula.</p>' : ""}
          <button class="btn" id="cr-comecar">Começar</button>
          ${aula ? '<button class="btn ghost" id="cr-cancelar">Voltar</button>' : ""}`;
      } else {
        corpo = `${aula ? `<section class="card cr-mini"><span>Falta da aula</span><span class="dig" id="cr-aula">--:--</span></section>` : ""}
          ${ajustesHTML}
          <section class="cr-round" id="cr-round" aria-live="polite"><small id="cr-r-rot"></small><span class="dig" id="cr-r">--:--</span><em id="cr-r-fase"></em><div class="cr-pts" id="cr-pts"></div></section>
          <p class="cr-dica" id="cr-dica" hidden>Troque de parceiro</p>
          <section class="card cr-cfg" id="cr-cfg"><div><b>${minSeg(g.cfg.lutaS)}</b><small>luta</small></div><div><b>${minSeg(g.cfg.descansoS)}</b><small>descanso</small></div><div><b id="cr-total">${g.cfg.rounds}</b><small>rounds</small></div></section>
          <section class="card cr-resumo" id="cr-resumo" hidden></section>
          <div class="cr-bts" id="cr-bts"><button class="btn dark" id="cr-pausar">Pausar</button><button class="btn ghost" id="cr-prox">Próximo round</button></div>
          <div class="cr-bts" id="cr-bts-fim" hidden><button class="btn" id="cr-novas">Novas lutas</button>${aula ? `<a class="btn ghost" href="${voltar}">Voltar à aula</a>` : ""}</div>
          <button class="btn ghost" id="cr-cheia">Tela cheia</button>`;
      }
      el.innerHTML = `<div class="cr">${topo}${corpo}
        <div class="cr-tv" id="cr-tv" hidden><header><span>${esc(aula ? `${e.academia?.nome || ""} · ${programaTexto(aula.programa)}`.replace(/^ · /, "") : "Cronômetro livre")}</span><span id="tv-round"></span></header>
          <div class="cr-tv-meio"><span class="dig" id="tv-num">--:--</span><em id="tv-fase"></em></div>
          <footer><span id="tv-aula"></span><button id="tv-sair">Sair da tela cheia</button></footer></div></div>`;
      ligar();
      tique();
    }

    function ligar() {
      const $ = s => el.querySelector(s);
      $("#cr-lutas")?.addEventListener("click", () => { som.destravar(); modo = "config"; desenhar(); });
      $("#cr-cancelar")?.addEventListener("click", () => { if (daAula) { location.hash = voltar; return; } modo = "aula"; desenhar(); });
      el.querySelectorAll("[data-mais],[data-menos]").forEach(b => b.addEventListener("click", () => {
        const k = b.dataset.mais || b.dataset.menos, [min, max, passo] = LIMITES[k];
        g.cfg[k] = Math.min(max, Math.max(min, g.cfg[k] + (b.dataset.mais ? passo : -passo))); salvar(); desenhar();
      }));
      el.querySelectorAll("[data-sug]").forEach(b => b.addEventListener("click", () => {
        const r = relogio(), restS = r && r.situacao === "andamento" ? Math.floor(r.restanteMs / 1000) : 30 * 60;
        const s = sugestoes(restS, g.cfg.descansoS)[Number(b.dataset.sug)];
        if (s) { g.cfg.rounds = s.rounds; g.cfg.lutaS = s.lutaS; salvar(); desenhar(); }
      }));
      $("#cr-comecar")?.addEventListener("click", () => { som.destravar(); g.sessao = novaSessao(g.cfg, Date.now()); anterior = null; modo = "rounds"; salvar(); desenhar(); });
      $("#cr-pausar")?.addEventListener("click", () => {
        som.destravar();
        if (g.sessao.pausadoEm != null) retomar(g.sessao, Date.now()); else pausar(g.sessao, Date.now());
        salvar(); tique();
      });
      $("#cr-prox")?.addEventListener("click", () => { som.destravar(); proximoRound(g.sessao, Date.now()); salvar(); tique(); });
      $("#cr-novas")?.addEventListener("click", () => { g.sessao = null; modo = "config"; salvar(); desenhar(); });
      const $aj = $("#cr-ajustes"), $bAj = $("#cr-ajustar");
      $bAj?.addEventListener("click", () => { ajustes = !ajustes; $aj.hidden = !ajustes; $bAj.setAttribute("aria-expanded", String(ajustes)); });
      $aj?.addEventListener("click", ev => {
        const a = ev.target.closest("[data-a]")?.dataset.a;
        if (a === "extra") g.extraMin += 5;
        if (a === "round") { maisUmRound(g.sessao); const t = $("#cr-total"); if (t) t.textContent = g.sessao.cfg.rounds; }
        if (a === "som") { som.ligado = !som.ligado; ev.target.textContent = som.ligado ? "Desligar o som" : "Ligar o som"; }
        if (a === "parar") { g.sessao = null; salvar(); if (daAula) { location.hash = voltar; return; } modo = aula ? "aula" : "config"; desenhar(); return; }
        salvar(); tique();
      });
      $("#cr-cheia")?.addEventListener("click", () => { som.destravar(); telaCheia(true); });
      $("#tv-sair")?.addEventListener("click", () => telaCheia(false));
    }

    function telaCheia(ligada) {
      el.classList.toggle("cr-cheia", ligada);
      el.querySelector("#cr-tv").hidden = !ligada;
      const doc = document;
      if (ligada && !doc.fullscreenElement) doc.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.("landscape").catch(() => {})).catch(() => {});
      if (!ligada && doc.fullscreenElement) doc.exitFullscreen?.().catch(() => {});
      tique();
    }
    const aoSairDaTelaCheia = () => { if (!document.fullscreenElement && el.classList.contains("cr-cheia")) telaCheia(false); };

    function tique() {
      const $ = s => el.querySelector(s), agora = Date.now(), r = relogio();
      // Relógio da aula (com aviso aos 5 min e no fim).
      if (r) {
        const txt = r.situacao === "antes" ? `${r.inicio}` : mmss(r.restanteMs);
        if ($("#cr-aula")) $("#cr-aula").textContent = txt;
        if ($("#cr-aula-rot")) $("#cr-aula-rot").textContent = r.situacao === "antes" ? "A aula começa às" : r.situacao === "acabou" ? "Aula encerrada" : "Falta da aula";
        if ($("#cr-aula-sub")) $("#cr-aula-sub").textContent = r.situacao === "andamento" ? `${Math.floor(r.decorridoMs / 60000)} min de aula` : r.situacao === "acabou" ? "Dá para estender em Ajustar, durante as lutas." : "";
        if ($("#cr-aula-barra")) $("#cr-aula-barra").style.width = `${(r.fracao * 100).toFixed(1)}%`;
        if ($("#cr-termino")) $("#cr-termino").textContent = r.termino;
        if (aulaAntes) {
          if (aulaAntes.restanteMs > 300000 && r.restanteMs <= 300000 && r.situacao === "andamento") som.aviso();
          if (aulaAntes.situacao === "andamento" && r.situacao === "acabou") som.termina();
        }
        aulaAntes = r;
      }
      $("#tv-aula") && ($("#tv-aula").textContent = r ? (r.situacao === "andamento" ? `Falta da aula: ${mmss(r.restanteMs)}` : r.situacao === "acabou" ? "Aula encerrada" : `A aula começa às ${r.inicio}`) : "");
      // Rounds.
      const s = g.sessao;
      if (!s || modo !== "rounds") {
        if ($("#tv-num")) { $("#tv-num").textContent = r ? (r.situacao === "antes" ? r.inicio : mmss(r.restanteMs)) : "--:--"; $("#tv-fase").textContent = r ? "Falta da aula" : ""; $("#tv-round").textContent = ""; }
        $("#cr-tv")?.setAttribute("data-fase", "aula");
        return;
      }
      const st = estadoRounds(s, agora), seg = Math.ceil(st.restanteMs / 1000);
      const fase = { prep: "Prepare-se", luta: "Lutando", descanso: "Descanso", fim: "Fim das lutas" }[st.fase];
      const rot = st.fase === "descanso" ? `Próximo: round ${st.round + 1} de ${st.rounds}` : st.fase === "fim" ? `${st.rounds} rounds` : `Round ${st.round} de ${st.rounds}`;
      const cls = { prep: "prep", luta: "luta", descanso: "desc", fim: "fim" }[st.fase];
      const $r = $("#cr-round");
      if ($r) {
        $r.className = `cr-round ${cls}${st.pausado ? " pausado" : ""}`;
        $("#cr-r").textContent = mmss(st.restanteMs);
        $("#cr-r-rot").textContent = st.pausado ? `${rot} · pausado` : rot;
        $("#cr-r-fase").textContent = fase;
        const feitos = st.fase === "fim" ? st.rounds : st.fase === "luta" ? st.round : st.fase === "descanso" ? st.round : st.round - 1;
        $("#cr-pts").innerHTML = Array.from({ length: st.rounds }, (_, i) => `<i class="${i < feitos ? "f" : ""}"></i>`).join("");
        $("#cr-dica").hidden = st.fase !== "descanso";
        $("#cr-pausar").textContent = st.pausado ? "Continuar" : "Pausar";
        $("#cr-prox").textContent = st.fase === "luta" ? (st.round >= st.rounds ? "Encerrar" : "Próximo round") : "Começar já";
        const fim = st.fase === "fim";
        $("#cr-bts").hidden = fim; $("#cr-bts-fim").hidden = !fim; $("#cr-cfg").hidden = fim;
        const $res = $("#cr-resumo"); $res.hidden = !fim;
        if (fim) $res.innerHTML = `<b>Lutas encerradas</b><div class="cr-res"><div><b>${st.rounds}</b><small>rounds</small></div><div><b>${duracaoTexto(Math.round(st.lutadoMs / 1000))}</b><small>lutando</small></div></div>`;
      }
      if ($("#tv-num")) {
        $("#cr-tv").setAttribute("data-fase", cls);
        $("#tv-num").textContent = mmss(st.restanteMs);
        $("#tv-fase").textContent = st.pausado ? `${fase} · pausado` : fase;
        $("#tv-round").textContent = rot;
      }
      // Sons nas viradas de fase.
      if (anterior && !st.pausado) {
        if (anterior.fase !== st.fase || anterior.round !== st.round) {
          if (st.fase === "luta") som.comeca();
          else if (anterior.fase === "luta") som.termina();
        } else if (st.fase === "luta" && anterior.seg > 10 && seg <= 10) som.tique();
        else if (st.fase === "prep" && seg !== anterior.seg && seg <= 3) som.tique();
      }
      anterior = { fase: st.fase, round: st.round, seg };
    }

    document.addEventListener("visibilitychange", aoVoltarParaTela);
    document.addEventListener("fullscreenchange", aoSairDaTelaCheia);
    pedirTelaAcesa();
    desenhar();
    timer = setInterval(tique, 250);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", aoVoltarParaTela);
      document.removeEventListener("fullscreenchange", aoSairDaTelaCheia);
      trava?.release?.().catch(() => {});
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    };
  }
};
