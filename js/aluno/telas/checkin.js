// Check-in de uma aula: #checkin/<turmaId>/<data>, #checkin/novo/<data> ou #checkin/editar/<aulaId>.
// O check-in (aula nova) só vale no dia e a até 50 m da academia; editar depois pode, só aula com check-in.
import { hojeISO, dataValida } from "../logica/datas.js";
import { mesclarTecnicas, faltaNota } from "../logica/tecnicas.js";
import { NOTAS, NOTA_DIFICIL, MOTIVOS_DIFICIL, notaDaAula } from "../../logica/feedback-aula.js";
import { aulaPrevista, CICLO_SEMANAS } from "../logica/ciclo.js";
import { CATEGORIAS } from "../logica/meujogo.js";
import { salvarAula } from "../dados.js";
import { esc, temaCurto, posicaoDoTema, dataCurta, horaTexto, toast, abrirFolha, perguntar } from "../ui/util.js";
import { conteudoPrevisto, minutosAgora, minutosDe } from "./comum.js";
import { irPara } from "../app.js";
import { avaliarLocal, distanciaTexto, ACADEMIA } from "../logica/local.js";

// Pede a posição ao celular (o próprio sistema pergunta se pode usar a localização).
function pegarPosicao() {
  return new Promise((ok, falha) => {
    if (!navigator.geolocation) return falha({ code: 99 });
    navigator.geolocation.getCurrentPosition(
      p => ok({ lat: p.coords.latitude, lng: p.coords.longitude, precisao: p.coords.accuracy }),
      falha, { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
  });
}

const horaDe = m => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(((m % 60) + 60) % 60).padStart(2, "0")}`;
const horaAgora = (d = new Date()) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

const RES = [["nao", "Não saiu", "bad", "✕"], ["asvezes", "Às vezes", "mid", "~"], ["bem", "Saiu bem", "good", "✓"]];

export default {
  menu: null,
  vivo: false,
  montar(el, params, { estado: e }) {
    const [modo, arg] = params;
    const editando = modo === "editar" ? e.aulas.find(a => a.id === arg) : null;
    if (modo === "editar" && !editando) { el.innerHTML = '<p class="vazio">Aula não encontrada.</p>'; return; }
    const hoje = hojeISO();
    // Regra: check-in só no dia da aula e na academia. Editar depois pode, mas só aula com check-in.
    const bloqueio = editando && editando.local?.verificado === false
      ? "Esta aula foi lançada sem check-in na academia, então não dá para editar."
      : !editando && dataValida(arg) && arg !== hoje
        ? "O check-in só vale no dia da aula, na academia. Não dá para lançar uma aula de outro dia." : "";
    if (bloqueio) {
      el.innerHTML = `<div class="ttl"><a class="back" href="#inicio" aria-label="Voltar">←</a>Check-in</div>
        <div class="local ruim"><span>📍 ${bloqueio}</span></div><a class="btn ghost" href="#inicio" style="text-decoration:none">Voltar ao início</a>`;
      return;
    }
    const turma = editando ? e.grade.find(t => t.id === editando.turmaId) || null
      : modo === "novo" ? null : e.grade.find(t => t.id === modo) || null;
    // Portal: o check-in vale de 30 min antes do início até 1 hora depois do fim da aula (o painel só aceita
    // a presença nesse intervalo) e precisa ser de uma turma da grade da academia.
    if (!editando) {
      const agora = minutosAgora(), ini = minutosDe(turma?.horario), fim = ini + (Number(turma?.duracaoMin) || 60);
      const fora = !turma ? "O check-in é de uma aula da grade da academia. Escolha a aula no Início ou na Grade."
        : agora < ini - 30 || agora > fim + 60 ? `O check-in desta aula abre às ${horaTexto(horaDe(ini - 30))} e vai até ${horaTexto(horaDe(fim + 60))}.` : "";
      if (fora) {
        el.innerHTML = `<div class="ttl"><a class="back" href="#inicio" aria-label="Voltar">←</a>Check-in</div>
          <div class="local ruim"><span>📍 ${esc(fora)}</span></div><a class="btn ghost" href="#inicio" style="text-decoration:none">Voltar ao início</a>`;
        return;
      }
    }
    const data = editando ? editando.data : hoje;
    const programaFixo = !editando && modo !== "novo" && (turma?.programa === "GB1" || turma?.programa === "GB2");

    // ---------- estado do formulário ----------
    const f = editando ? {
      programa: editando.prevista?.programa || editando.realizada?.programa || "a definir",
      horario: editando.horario, professor: editando.professor || "",
      prevista: editando.prevista, sel: { ...editando.realizada },
      temaLivre: editando.realizada?.temaLivre || "",
      tecnicas: mesclarTecnicas(conteudoPrevisto(e.curriculo, editando.realizada)?.tecnicas || [], editando.tecnicas || []),
      nota: notaDaAula(editando), dificil: [...(editando.dificil || [])], comentario: editando.comentario || "",
      aprendi: editando.aprendi || "", revisar: editando.revisar || "",
      rolaSofri: [...(editando.rolaSofri || [])], duracaoMin: editando.duracaoMin || 60,
      fotoId: editando.fotoId || null, fotoNova: null
    } : {
      programa: turma?.programa || "a definir",
      horario: turma?.horario || "19:00", professor: turma?.professor || "",
      prevista: null, sel: null, temaLivre: "", tecnicas: [], nota: null, dificil: [], comentario: "", aprendi: "", revisar: "",
      rolaSofri: [], duracaoMin: Number(turma?.duracaoMin) || 60, fotoId: null, fotoNova: null
    };

    const recalcularPrevista = () => {
      f.prevista = aulaPrevista(data, { programa: f.programa, aula: turma?.aula ?? null }, e.ancoras);
      f.sel = { programa: f.prevista.programa, semana: f.prevista.semana, aula: f.prevista.aula };
      f.temaLivre = "";
      carregarTecnicasDoCurriculo();
    };
    const carregarTecnicasDoCurriculo = () => {
      const c = conteudoPrevisto(e.curriculo, f.sel);
      // mantém as notas já dadas e as técnicas adicionadas à mão
      f.tecnicas = mesclarTecnicas(c?.tecnicas || [], f.tecnicas.filter(t => t.extra || t.resultado));
    };
    if (!editando && f.programa !== "a definir") recalcularPrevista();

    // ---------- localização: o check-in de hoje só vale na academia ----------
    const loc = { estado: "parado" };
    const precisaLocal = () => !editando;
    async function verificarLocal() {
      loc.estado = "buscando"; if (el.isConnected && el.querySelector("#salvar")) { guardarTextos(); desenhar(); }
      try {
        Object.assign(loc, avaliarLocal(await pegarPosicao()));
        loc.estado = loc.ok ? "ok" : "longe";
      } catch (err) {
        loc.estado = "erro";
        loc.motivo = err?.code === 1 ? "negado" : err?.code === 3 ? "tempo" : "sem";
      }
      if (el.isConnected) { guardarTextos(); desenhar(); }
    }
    const avisoLocal = () => {
      if (editando) return "";
      const tentar = '<button type="button" class="local-tentar" id="localTentar">Tentar de novo</button>';
      if (loc.estado === "ok") return `<div class="local ok"><span>📍 Você está na academia <small>(${distanciaTexto(loc.distancia)})</small></span></div>`;
      if (loc.estado === "longe") return `<div class="local ruim"><span>📍 Você está a <b>${distanciaTexto(loc.distancia)}</b> da academia. O check-in só vale a até ${ACADEMIA.raio} m da ${ACADEMIA.nome}.</span>${tentar}</div>`;
      if (loc.estado === "erro") return `<div class="local ruim"><span>📍 ${loc.motivo === "negado"
        ? "Libere a localização para fazer o check-in: Ajustes › Privacidade › Serviços de Localização › Sites do Safari › Perguntar ou Permitir."
        : loc.motivo === "tempo" ? "O GPS demorou para responder. Vá para um lugar aberto ou perto da porta."
        : "Este aparelho não informou a localização."}</span>${tentar}</div>`;
      return `<div class="local buscando"><span>📍 Conferindo se você está na academia…</span></div>`;
    };

    // ---------- desenho ----------
    function desenhar() {
      const definido = f.programa === "GB1" || f.programa === "GB2";
      const cont = definido ? conteudoPrevisto(e.curriculo, f.sel) : null;
      const igual = f.sel && f.prevista && !f.temaLivre && f.sel.semana === f.prevista.semana && f.sel.aula === f.prevista.aula;
      const titulo = f.temaLivre ? esc(f.temaLivre)
        : cont ? `Semana ${f.sel.semana}: ${esc(temaCurto(cont.tema))}`
        : definido ? `Semana ${f.sel?.semana ?? "?"} · tema a registrar` : "";
      const sub = cont && !f.temaLivre ? esc(posicaoDoTema(cont.tema)) : "";

      el.innerHTML = `
        <div class="ttl"><a class="back" href="#inicio" aria-label="Voltar">←</a>${editando ? "Editar aula" : "Check-in"}</div>
        ${avisoLocal()}
        <div class="plan">
          <div class="k">${dataCurta(data) + " · "}${modo === "novo" ? `<input id="hora" type="time" value="${esc(f.horario)}" aria-label="Horário" style="background:transparent;border:0;color:#fff;font:inherit;width:72px;color-scheme:dark">` : horaTexto(esc(f.horario))}${f.professor ? " · " + esc(f.professor) : ""}</div>
          ${!definido ? `
            <p style="margin:8px 0 4px">${turma?.programa === "GB1+GB2" ? "Turma GB1 + GB2: qual currículo foi dado?" : "Qual programa?"}</p>
            <div class="yn">${["GB1", "GB2"].map(p => {
              const prev = aulaPrevista(data, { programa: p, aula: turma?.aula ?? null }, e.ancoras);
              const c = conteudoPrevisto(e.curriculo, prev);
              const dica = prev.semana ? `Sem. ${prev.semana}${c ? " · " + esc(temaCurto(c.tema)) : ""}` : "";
              return `<button data-prog="${p}">${p}${dica ? `<small style="display:block;font-weight:600;font-size:10.5px;opacity:.8;margin-top:2px">${dica}</small>` : ""}</button>`;
            }).join("")}</div>` : `
            <h4>${titulo}</h4>
            ${sub ? `<p>${sub}</p>` : ""}
            ${!f.temaLivre && !f.sel?.aula ? `<p style="margin-top:8px">Qual aula? <span class="ab">${["A", "B"].map(x => `<button data-ab="${x}">${x}</button>`).join("")}</span></p>` : ""}
            <div class="plan-linha">
              <span class="plan-tag">${f.programa}${!f.temaLivre && f.sel?.aula ? ` · Aula ${f.sel.aula}` : ""}${f.sel?.semana && !f.temaLivre ? ` · Semana ${f.sel.semana}` : ""}${igual ? " · prevista" : ""}</span>
              <button id="outra" class="plan-trocar">Foi outra aula</button>
            </div>`}
        </div>

        ${definido ? `
        <div>
          <div class="k">Como saiu cada técnica <span class="dica">toque só no que você treinou</span></div>
          <div class="tech">
            ${f.tecnicas.map((t, i) => `<div class="tr2${t.resultado ? " r-" + t.resultado : ""}"><div class="tn"><b>${esc(t.nome)}</b><small>${esc(t.categoria || "sem posição")}</small></div>
              <div class="ic" role="group" aria-label="${esc(t.nome)}">${RES.map(([v, txt, cor, ic]) =>
                `<button data-t="${i}" data-r="${v}" class="${t.resultado === v ? "on " + cor : ""}" aria-pressed="${t.resultado === v}" aria-label="${txt}"><i>${ic}</i><small>${txt}</small></button>`).join("")}</div></div>`).join("")}
            ${!f.tecnicas.length ? '<p class="muted" style="margin:0;font-size:12.5px">Esta aula não tem técnicas cadastradas. Adicione o que treinou.</p>' : ""}
            <button class="chip add" id="addTec" style="align-self:flex-start">+ adicionar técnica</button>
          </div>
        </div>` : ""}

        <div>
          <div class="k">No rola, onde sofri? <span class="dica">opcional</span></div>
          <div class="chips" style="margin-top:6px">${CATEGORIAS.map(c => `<button class="chip ${f.rolaSofri.includes(c) ? "on" : ""}" data-rola="${esc(c)}">${esc(c)}</button>`).join("")}</div>
        </div>
        <div>
          <div class="k">Como foi a aula para você? <span class="dica">1 = muito difícil · 5 = tranquila</span></div>
          <div class="notas-aula" role="group" aria-label="Nota da aula">${NOTAS.map(n => `<button data-nota="${n.valor}" class="${f.nota === n.valor ? "on" : ""}" aria-pressed="${f.nota === n.valor}"><b>${n.valor}</b><small>${n.nome}</small></button>`).join("")}</div>
        </div>
        ${f.nota != null && f.nota <= NOTA_DIFICIL ? `<div>
          <div class="k">O que foi difícil? <span class="dica">toque em quantos quiser</span></div>
          <div class="chips" style="margin-top:6px">${opcoesDificil().map(m =>
            `<button class="chip ${f.dificil.includes(m) ? "on" : ""}" data-dif="${esc(m)}" aria-pressed="${f.dificil.includes(m)}">${esc(m)}</button>`).join("")}</div>
        </div>` : ""}
        <div class="field"><label for="comentario">Comentário para o professor <span class="dica">opcional</span></label>
          <textarea class="input" maxlength="280" id="comentario" rows="2" placeholder="Ex.: não entendi a troca de pegada">${esc(f.comentario)}</textarea>
          <small class="muted" style="display:block;margin-top:4px">Sua avaliação vai para o professor da aula, sem o seu nome. Em turma pequena, ele pode deduzir quem marcou.</small></div>
        <details class="nota"${f.aprendi || f.revisar ? " open" : ""}>
          <summary>+ Anotação <span class="dica">opcional</span></summary>
          <div class="field"><label for="aprendi">Algum detalhe para lembrar?</label><textarea class="input" maxlength="4000" id="aprendi" rows="3" placeholder="Ex.: no leg drag, segurar a calça antes de girar">${esc(f.aprendi)}</textarea></div>
          ${f.revisar ? `<div class="field"><label for="revisar">O que revisar</label><textarea class="input" maxlength="4000" id="revisar" rows="2">${esc(f.revisar)}</textarea></div>` : ""}
        </details>
        <p id="erro" class="aviso" hidden></p>
        <button class="btn" id="salvar">${editando ? "Salvar aula" : "Fazer check-in"}</button>`;

      ligar();
    }

    const guardarTextos = () => {
      f.aprendi = el.querySelector("#aprendi")?.value ?? f.aprendi;
      f.revisar = el.querySelector("#revisar")?.value ?? f.revisar;
      f.comentario = el.querySelector("#comentario")?.value ?? f.comentario;
      f.duracaoMin = Number(el.querySelector("#dur")?.value) || f.duracaoMin;
      const h = el.querySelector("#hora"); if (h) f.horario = h.value || f.horario;
    };
    const redesenhar = () => { guardarTextos(); desenhar(); };
    // "O que foi difícil?": as técnicas da aula + os motivos fixos (o que sumiu da tela não é enviado).
    function opcoesDificil() { return [...new Set([...f.tecnicas.map(t => t.nome), ...MOTIVOS_DIFICIL])]; }

    function ligar() {
      el.querySelectorAll("[data-prog]").forEach(b => b.onclick = () => { f.programa = b.dataset.prog; recalcularPrevista(); redesenhar(); });
      el.querySelectorAll("[data-ab]").forEach(b => b.onclick = () => { f.sel.aula = b.dataset.ab; carregarTecnicasDoCurriculo(); redesenhar(); });
      const outra = el.querySelector("#outra");
      if (outra) outra.onclick = () => escolherOutra();
      el.querySelectorAll("[data-t]").forEach(b => b.onclick = () => {
        const t = f.tecnicas[+b.dataset.t];
        t.resultado = t.resultado === b.dataset.r ? null : b.dataset.r;
        redesenhar();
      });
      const add = el.querySelector("#addTec"); if (add) add.onclick = () => adicionarTecnica();
      el.querySelectorAll("[data-nota]").forEach(b => b.onclick = () => { f.nota = f.nota === +b.dataset.nota ? null : +b.dataset.nota; redesenhar(); });
      el.querySelectorAll("[data-dif]").forEach(b => b.onclick = () => {
        const m = b.dataset.dif;
        f.dificil = f.dificil.includes(m) ? f.dificil.filter(x => x !== m) : [...f.dificil, m];
        redesenhar();
      });
      el.querySelectorAll("[data-rola]").forEach(b => b.onclick = () => {
        const c = b.dataset.rola;
        f.rolaSofri = f.rolaSofri.includes(c) ? f.rolaSofri.filter(x => x !== c) : [...f.rolaSofri, c];
        redesenhar();
      });
      el.querySelector("#salvar").onclick = salvar;
      const tentar = el.querySelector("#localTentar"); if (tentar) tentar.onclick = () => verificarLocal();
    }

    function escolherOutra() {
      guardarTextos();
      abrirFolha((folha, fechar) => {
        let prog = f.programa, aula = f.sel?.aula || "A";
        const prev = p => aulaPrevista(data, { programa: p, aula: turma?.aula ?? null }, e.ancoras);
        const opcoes = () => Array.from({ length: CICLO_SEMANAS }, (_, i) => i + 1).map(n => {
          const c = conteudoPrevisto(e.curriculo, { programa: prog, semana: n, aula: "A" });
          return `<option value="${n}" ${(f.sel?.programa === prog ? f.sel?.semana : prev(prog).semana) === n ? "selected" : ""}>Semana ${n}${c ? " · " + esc(temaCurto(c.tema)) : " (sem conteúdo)"}</option>`;
        }).join("");
        const p0 = f.prevista, c0 = p0 && conteudoPrevisto(e.curriculo, p0);
        folha.innerHTML = `<h3>Qual foi a aula?</h3>
          ${p0?.semana && p0?.aula ? `<button class="btn ghost" id="prevista">Foi a prevista: ${esc(p0.programa)} · Semana ${p0.semana} · Aula ${p0.aula}${c0 ? `<small style="display:block;font-weight:600;opacity:.75">${esc(temaCurto(c0.tema))}</small>` : ""}</button>` : ""}
          ${!programaFixo ? `<div class="field"><label>Programa</label><div class="chips">${["GB1", "GB2"].map(p => `<button class="chip ${prog === p ? "on" : ""}" data-p="${p}">${p}</button>`).join("")}</div></div>` : ""}
          <div class="field"><label for="sSem">Semana do ciclo</label><select class="input" id="sSem">${opcoes()}</select></div>
          <div class="field"><label>Aula</label><div class="chips">${["A", "B"].map(x => `<button class="chip ${aula === x ? "on" : ""}" data-x="${x}">Aula ${x}</button>`).join("")}</div></div>
          <div class="field"><label for="sLivre">Ou escreva o tema (aula fora do currículo)</label><input class="input" maxlength="120" id="sLivre" value="${esc(f.temaLivre)}" placeholder="Ex.: saída da guarda fechada"></div>
          <div class="acoes"><button class="btn ghost" id="cancelar">Cancelar</button><button class="btn" id="ok">Usar esta</button></div>`;
        folha.querySelector("#prevista")?.addEventListener("click", () => {
          f.programa = p0.programa; f.sel = { ...p0 }; f.temaLivre = ""; carregarTecnicasDoCurriculo(); fechar(); desenhar();
        });
        folha.querySelectorAll("[data-p]").forEach(b => b.onclick = () => {
          prog = b.dataset.p;
          folha.querySelectorAll("[data-p]").forEach(o => o.classList.toggle("on", o === b));
          folha.querySelector("#sSem").innerHTML = opcoes();
        });
        folha.querySelectorAll("[data-x]").forEach(b => b.onclick = () => {
          aula = b.dataset.x;
          folha.querySelectorAll("[data-x]").forEach(o => o.classList.toggle("on", o === b));
        });
        folha.querySelector("#cancelar").onclick = fechar;
        folha.querySelector("#ok").onclick = () => {
          const livre = folha.querySelector("#sLivre").value.trim();
          if (prog !== f.programa) { f.programa = prog; f.prevista = aulaPrevista(data, { programa: prog, aula: turma?.aula ?? null }, e.ancoras); }
          f.temaLivre = livre;
          f.sel = { programa: f.programa, semana: Number(folha.querySelector("#sSem").value), aula };
          if (!livre) carregarTecnicasDoCurriculo(); else f.tecnicas = f.tecnicas.filter(t => t.extra);
          fechar(); desenhar();
        };
      });
    }

    function adicionarTecnica() {
      guardarTextos();
      abrirFolha((folha, fechar) => {
        let cat = null;
        folha.innerHTML = `<h3>Adicionar técnica</h3>
          <div class="field"><label for="tNome">Nome</label><input class="input" maxlength="150" id="tNome" placeholder="Ex.: Raspagem de gancho"></div>
          <div class="field"><label>Posição</label><div class="chips">${CATEGORIAS.map(c => `<button class="chip" data-c="${esc(c)}">${esc(c)}</button>`).join("")}</div></div>
          <p class="aviso" id="tErro" hidden>Escreva o nome e escolha a posição.</p>
          <div class="acoes"><button class="btn ghost" id="cancelar">Cancelar</button><button class="btn" id="ok">Adicionar</button></div>`;
        folha.querySelectorAll("[data-c]").forEach(b => b.onclick = () => {
          cat = b.dataset.c; folha.querySelectorAll("[data-c]").forEach(o => o.classList.toggle("on", o === b));
        });
        folha.querySelector("#cancelar").onclick = fechar;
        folha.querySelector("#ok").onclick = () => {
          const nome = folha.querySelector("#tNome").value.trim();
          if (!nome || !cat) { folha.querySelector("#tErro").hidden = false; return; }
          f.tecnicas.push({ nome, categoria: cat, resultado: null, extra: true });
          fechar(); desenhar();
        };
        setTimeout(() => folha.querySelector("#tNome").focus(), 50);
      });
    }

    async function salvar() {
      guardarTextos();
      const erro = el.querySelector("#erro");
      const definido = f.programa === "GB1" || f.programa === "GB2";
      const falta = !definido ? "Escolha GB1 ou GB2." : !f.temaLivre && !f.sel?.aula ? "Escolha a aula A ou B." : "";
      const semLocal = precisaLocal() && loc.estado !== "ok"
        ? (loc.estado === "buscando" ? "Espere: ainda estou conferindo se você está na academia." : `O check-in de hoje só vale na academia (até ${ACADEMIA.raio} m).`) : "";
      if (falta || semLocal) {
        erro.textContent = falta || semLocal; erro.hidden = false; erro.scrollIntoView({ block: "center" });
        return;
      }
      if (faltaNota(f.tecnicas) && !await perguntar("Nenhuma técnica marcada",
        "Sem marcar como saiu cada técnica, esta aula não entra no Meu jogo. Salvar assim mesmo?", "Salvar assim", "Voltar e marcar")) return;
      const btn = el.querySelector("#salvar");
      btn.disabled = true; btn.textContent = "Salvando…";
      try {
        const prevista = f.prevista || { programa: f.programa, semana: f.sel?.semana ?? null, aula: f.sel?.aula ?? null };
        const realizada = { programa: f.programa, semana: f.sel?.semana ?? null, aula: f.temaLivre ? null : f.sel?.aula ?? null, ...(f.temaLivre ? { temaLivre: f.temaLivre } : {}) };
        const aula = {
          ...(editando ? { id: editando.id, ...(editando.criadoEm ? { criadoEm: editando.criadoEm } : {}) } : {}),
          data, horario: f.horario, professor: f.professor, duracaoMin: f.duracaoMin,
          turmaId: turma?.id || null,
          prevista, foiPrevista: !f.temaLivre && realizada.semana === prevista.semana && realizada.aula === prevista.aula,
          realizada,
          tecnicas: f.tecnicas.filter(t => t.resultado).map(({ nome, categoria, resultado }) => ({ nome, categoria, resultado })),
          // Nota de 1 a 5 (os rostos antigos gravavam "dificuldade": ao salvar, fica só a nota).
          nota: f.nota, dificil: f.nota != null && f.nota <= NOTA_DIFICIL ? f.dificil.filter(m => opcoesDificil().includes(m)) : [], comentario: f.comentario.trim(), dificuldade: null,
          aprendi: f.aprendi.trim(), revisar: f.revisar.trim(),
          rolaSofri: f.rolaSofri,
          // Onde foi feito o check-in (só no check-in novo; a presença marcada pela academia não tem distância).
          ...(editando ? (editando.local ? { local: editando.local } : {})
            : { local: { verificado: true, distancia: loc.distancia, precisao: loc.precisao }, horaCheckin: horaAgora() })
        };
        // No portal, a grade e o currículo são da academia: o check-in grava a presença e o diário do aluno.
        await salvarAula(e.uid, aula);
        toast(editando ? "Aula atualizada." : "Check-in feito! Aula salva.");
        irPara(editando ? "aula" : "inicio", ...(editando ? [editando.id] : []));
      } catch (err) {
        console.error(err);
        btn.disabled = false; btn.textContent = editando ? "Salvar aula" : "Fazer check-in";
        erro.textContent = "Não consegui salvar. Confira a internet e tente de novo."; erro.hidden = false;
      }
    }

    function pedirTema(tecnicas) {
      return new Promise(resolve => abrirFolha((folha, fechar) => {
        folha.innerHTML = `<h3>Tema da aula</h3>
          <div class="field"><label for="tema">Como chamar esta aula?</label><input class="input" maxlength="150" id="tema" value="${esc(tecnicas.map(t => t.nome).join(" e "))}"></div>
          <button class="btn" id="ok">Salvar</button>`;
        folha.querySelector("#ok").onclick = () => { const v = folha.querySelector("#tema").value.trim(); fechar(); resolve(v); };
      }, () => resolve(null)));
    }

    desenhar();
    if (!editando) verificarLocal();
  }
};
