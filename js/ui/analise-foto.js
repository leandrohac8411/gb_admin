// Presença pela foto (painel e /professor). Com alunos com rosto cadastrado, reconhece quem é quem (cada rosto
// aparece recortado ao lado do aluno sugerido); o resto segue pela sugestão por frequência. Quem tira a foto
// sempre confere antes de gravar. Um rosto pode ser marcado como convidado (só o nome; o rosto não é guardado).
// fonte: ver js/logica/fonte-foto.js. guardar = cópia reduzida da foto, guardada ao confirmar se "Guardar a foto"
// estiver marcado e todas as crianças marcadas tiverem autorização de imagem; aoGuardar avisa a tela.
import { esc, abrirFolha, toast, horaTexto, dataLonga } from "./util.js";
import { detectarRostos, descreverRostos } from "../rostos.js";
import { reconhecer, cadastradosDe, escolhaInicial, alunosSemRosto, presencasDosRostos, resumoDosRostos } from "../logica/reconhecimento.js";
import { recorte } from "../logica/cadastro-rosto.js";
import { semAutorizacao, idFotoAula } from "../logica/foto-aula.js";
import { sugerirPresenca, pessoasParaSugerir } from "../logica/presenca-foto.js";
import { aprendizadosDaFoto } from "../logica/fonte-foto.js";
import { chaveNome } from "../logica/convidados.js";
import { pessoa, porId } from "../telas/comum.js";

// esperar/refazer: painel recém-aberto, rostos ainda chegando. A folha abre na hora (foto + animação) e a análise
// começa quando eles chegam; refazer() devolve a fonte com os rostos.
export function abrirAnalise(fonte, turma, data, foto, pronto, { guardar = null, aoGuardar = null, esperar = null, refazer = null } = {}) {
  let cadastrados = cadastradosDe(fonte);
  let reconhecendo = cadastrados.length > 0, carregandoRostos = !!esperar;
  let rostos = null, erro = null, pessoas = 0, pessoasDigitadas = false, professorNaFoto = true, marcas = null, escolhas = null, marcasMostradas = false, guardarFoto = true;
  const extras = []; // convidados sem rosto na foto (só o nome)
  const alunosPorId = porId(fonte.alunos);
  const reaisAtivos = fonte.alunos.filter(a => a.status === "ativo").sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"));
  const professores = fonte.professores || [], prospects = fonte.prospectsDaAula || [];
  // Professor reconhecido aparece com o nome e não conta como aluno. Se ele treinou, "Treinou" lança a
  // presença na ficha de aluno ligada a ele (em Professores), onde contam frequência e graduação.
  const idsProf = new Set(professores.map(p => p.id)), ehProf = id => !!id && idsProf.has(id);
  const alunoDoProf = id => { const a = professores.find(p => p.id === id)?.alunoId; return a && fonte.alunos.some(x => x.id === a && x.status === "ativo") ? a : ""; };
  const profReconhecido = () => (escolhas || []).some(e => ehProf(e.alunoId));
  const dosAlunos = () => (escolhas || []).filter(e => !e.convidado);
  const nomesSugeridos = [...new Set([...prospects.map(p => p.nome), ...(fonte.nomesConvidados || [])])];
  // Convidados a gravar: rostos marcados como convidado + os sem rosto; nome igual ao de um prospect da aula liga a ele.
  const convidadosFinais = () => [...(escolhas || []).filter(e => e.convidado).map(e => e.convidado), ...extras]
    .map(c => { const p = c.prospectId ? prospects.find(x => x.id === c.prospectId) : prospects.find(x => chaveNome(x.nome) === chaveNome(c.nome));
      return { nome: p ? p.nome : String(c.nome || "").trim(), prospectId: p?.id || null }; })
    .filter(c => c.nome)
    .map(c => (c.prospectId ? c : { nome: c.nome }));
  abrirFolha((el, fechar) => {
    const jaPresente = id => fonte.checkins.some(c => c.alunoId === id && c.turmaId === turma.id && c.data === data);
    const regra = { ehProf, alunoDoProf, jaPresente };
    const desenhar = () => {
      const porRosto = new Set(dosAlunos().filter(e => e.marcado && e.alunoId).map(e => ehProf(e.alunoId) ? alunoDoProf(e.alunoId) : e.alunoId).filter(Boolean));
      const sugestao = sugerirPresenca(fonte, turma, data, pessoasParaSugerir({ reconhecendo, pessoas, digitado: pessoasDigitadas })).filter(x => !porRosto.has(x.aluno.id));
      if (!marcas) marcas = new Map(sugestao.map(x => [x.aluno.id, x.marcado]));
      const novos = sugestao.filter(x => !x.presente && marcas.get(x.aluno.id));
      const novosRosto = presencasDosRostos(dosAlunos(), regra);
      const res = escolhas?.length ? resumoDosRostos(dosAlunos(), regra) : null;
      const nConv = convidadosFinais().length, rostosConv = (escolhas || []).filter(e => e.convidado).length;
      // O botão conta todo mundo que a foto marca como presente, inclusive quem já estava na lista
      // (esses só não são gravados de novo).
      const total = novos.length + novosRosto.length + (res?.jaEstavam || 0);
      const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
      const resumo = res ? [plural(res.novos + res.jaEstavam, "presente", "presentes") + (res.jaEstavam ? ` (${res.jaEstavam} já ${res.jaEstavam === 1 ? "estava" : "estavam"} na lista)` : ""),
        rostosConv && plural(rostosConv, "convidado", "convidados"),
        res.professores && plural(res.professores, "professor sem presença", "professores sem presença"), res.semAluno && plural(res.semAluno, "rosto sem aluno escolhido", "rostos sem aluno escolhido"),
        res.desmarcados && plural(res.desmarcados, "desmarcado", "desmarcados")].filter(Boolean) : [];
      // Guardar a foto: só se todas as crianças marcadas como presentes tiverem autorização de imagem.
      const naFoto = [...porRosto, ...novos.map(x => x.aluno.id)];
      const bloqueio = guardar ? semAutorizacao(naFoto, alunosPorId) : [];
      const vaiGuardar = !!guardar && guardarFoto && !bloqueio.length;
      const valorDoSelect = e => (e.convidado ? (e.convidado.experimental ? "exp" : "cv:novo") : e.alunoId);
      const rotuloBotao = total || nConv
        ? `Registrar ${[total && plural(total, "presença", "presenças"), nConv && plural(nConv, "convidado", "convidados")].filter(Boolean).join(" e ")}`
        : vaiGuardar ? "Guardar só a foto" : "Nada novo para marcar";
      el.innerHTML = `<h3>Presença pela foto</h3>
        <p class="muted" style="margin:0">${horaTexto(turma.horario)} · ${dataLonga(data)} · ${reconhecendo ? "os rostos cadastrados são reconhecidos" : "a foto mostra quantos; a lista sugere quem"}. Confira antes de confirmar.</p>
        <div class="analise-foto"><span class="af-quadro${!rostos && !erro ? " lendo" : ""}"><img src="${esc(foto)}" alt="Foto da aula">
          ${rostos ? `<svg class="af-marcas${marcasMostradas ? "" : " surgindo"}" viewBox="0 0 ${rostos.largura} ${rostos.altura}" preserveAspectRatio="none" aria-hidden="true">${rostos.rostos.map((r, i) =>
            `<rect x="${r.x.toFixed(1)}" y="${r.y.toFixed(1)}" width="${r.w.toFixed(1)}" height="${r.h.toFixed(1)}" rx="${(r.w * 0.12).toFixed(1)}" style="animation-delay:${i * 90}ms"/>`).join("")}</svg>` : ""}
          ${!rostos && !erro ? `<div class="analise-carregando">${carregandoRostos ? "Carregando os rostos da academia…" : reconhecendo ? "Reconhecendo os rostos…" : "Procurando rostos na foto…"}</div>` : ""}</span></div>
        ${erro ? `<p class="aviso" style="margin:0">Não consegui analisar a foto (${esc(erro)}). Informe abaixo quantos alunos aparecem.</p>`
          : rostos ? `<p style="margin:0"><b>Encontrei ${rostos.rostos.length} rosto${rostos.rostos.length === 1 ? "" : "s"}</b> na foto.</p>` : ""}
        <datalist id="af-conv-nomes">${nomesSugeridos.map(n => `<option value="${esc(n)}">`).join("")}</datalist>
        ${escolhas?.length ? `<div class="secao">Reconhecidos na foto</div>
          <div class="lista rec-lista">${escolhas.map((e, i) => `<div class="rec-linha">
            <canvas class="rec-rosto" width="72" height="72" data-i="${i}" aria-hidden="true"></canvas>
            <div class="cresce"><select class="input" data-sel="${i}" aria-label="Quem é o rosto ${i + 1}">
              <option value="">Ninguém / não é aluno</option>
              ${professores.length ? `<optgroup label="Professores">${professores.map(p => `<option value="${esc(p.id)}"${p.id === valorDoSelect(e) ? " selected" : ""}>Prof. ${esc(p.nome)}</option>`).join("")}</optgroup>` : ""}
              <optgroup label="Alunos">${reaisAtivos.map(a => `<option value="${esc(a.id)}"${a.id === valorDoSelect(e) ? " selected" : ""}>${esc(a.nome)}</option>`).join("")}</optgroup>
              <optgroup label="Visitante">${prospects.length ? `<option value="exp"${valorDoSelect(e) === "exp" ? " selected" : ""}>Experimental</option>` : ""}
                <option value="cv:novo"${valorDoSelect(e) === "cv:novo" ? " selected" : ""}>Convidado (digitar o nome)</option></optgroup></select>
              ${e.convidado?.experimental ? `<select class="input" data-exp="${i}" aria-label="Quem é o experimental do rosto ${i + 1}">
                <option value="">Quem é o experimental?</option>
                ${prospects.map(p => `<option value="${esc(p.id)}"${e.convidado.prospectId === p.id ? " selected" : ""}>${esc(p.nome)}</option>`).join("")}</select>` : ""}
              ${e.convidado && !e.convidado.experimental ? `<input class="input af-conv" list="af-conv-nomes" data-cnome="${i}" placeholder="Nome do convidado" maxlength="80" value="${esc(e.convidado.nome)}" aria-label="Nome do convidado do rosto ${i + 1}">` : ""}
              ${e.alunoId && !ehProf(e.alunoId) && jaPresente(e.alunoId) ? '<small class="muted">já estava na lista de presença</small>' : ""}</div>
            <span class="pill ${e.convidado || ehProf(e.alunoId) ? "info" : e.estado === "reconhecido" ? "ok" : e.estado === "duvida" ? "alerta" : ""}">${e.convidado ? (e.convidado.experimental ? "Experimental" : "Convidado") : ehProf(e.alunoId) ? "Professor" : e.estado === "reconhecido" ? "Reconhecido" : e.estado === "duvida" ? "Confira" : "Desconhecido"}</span>
            ${e.convidado ? "" : ehProf(e.alunoId) ? (alunoDoProf(e.alunoId) ? `<label class="check"><input type="checkbox" data-mar="${i}"${e.marcado ? " checked" : ""}> Treinou</label>` : '<small class="check muted">só professor · não treina</small>') : `<label class="check"><input type="checkbox" data-mar="${i}"${e.marcado ? " checked" : ""}${e.alunoId ? "" : " disabled"}> Presente</label>`}</div>`).join("")}</div>
          <div class="secao">Outros alunos (sugestão pela frequência)</div>` : ""}
        <div class="campos">
          <div class="field"><label for="af-n">Alunos na foto${escolhas?.length ? " (sem contar os reconhecidos)" : ""}</label><input class="input" type="number" min="0" max="80" id="af-n" value="${pessoas}"></div>
          ${profReconhecido() ? '<p class="muted" style="align-self:end;margin:0">O professor foi reconhecido na foto e não conta como aluno.</p>'
            : `<label class="check" style="align-self:end"><input type="checkbox" id="af-prof"${professorNaFoto ? " checked" : ""}${rostos ? "" : " disabled"}> O professor está na foto</label>`}
        </div>
        <div class="lista" style="max-height:34vh;overflow:auto">${sugestao.map(x => `<label class="sug${x.presente ? " ja" : ""}">
          <input type="checkbox" data-a="${esc(x.aluno.id)}"${marcas.get(x.aluno.id) ? " checked" : ""}${x.presente ? " disabled" : ""}>
          ${pessoa(x.aluno, x.presente ? "já estava na lista de presença" : x.vezes ? `veio ${x.vezes}× nesta turma nos últimos 3 meses` : x.mesmoDia ? `treina em outra turma deste dia (${x.mesmoDia}×)` : "não costuma vir neste horário")}
          ${x.presente ? '<span class="pill ok">Presente</span>' : ""}</label>`).join("")}</div>
        <div class="af-convidados">${extras.map((c, i) => `<div class="af-conv-linha"><input class="input af-conv" list="af-conv-nomes" data-extra="${i}" placeholder="Nome do convidado" maxlength="80" value="${esc(c.nome)}" aria-label="Nome do convidado ${i + 1}">
            <button type="button" class="btn ghost peq" data-tirar="${i}" aria-label="Tirar convidado">✕</button></div>`).join("")}
          <button type="button" class="btn sec peq" id="af-mais-conv">+ Convidado sem rosto na foto</button></div>
        ${res ? `<p class="af-resumo"><b>${plural(res.rostos + rostosConv, "rosto", "rostos")}:</b> ${resumo.join(" · ")}${novos.length ? ` · mais ${plural(novos.length, "aluno", "alunos")} pela frequência` : ""}</p>` : ""}
        ${guardar ? `<div class="af-guardar"><label class="check"><input type="checkbox" id="af-guardar"${vaiGuardar ? " checked" : ""}${bloqueio.length ? " disabled" : ""}> Guardar a foto desta aula</label>
          ${bloqueio.length ? `<small class="aviso">Não dá para guardar: ${esc(bloqueio.join(", "))} ${bloqueio.length === 1 ? "não tem" : "não têm"} autorização de uso de imagem.</small>` : '<small class="muted">Fica no registro da aula (e depois no portal do aluno).</small>'}</div>` : ""}
        <div class="acoes"><button class="btn ghost" id="af-x">Cancelar</button><button class="btn" id="af-ok"${total || nConv || vaiGuardar ? "" : " disabled"}>${rotuloBotao}</button></div>`;
      // Recortes dos rostos, desenhados da própria foto (só na tela, nada é guardado).
      if (escolhas?.length) {
        const img = el.querySelector(".af-quadro img");
        const pintar = () => el.querySelectorAll(".rec-rosto").forEach(c => {
          const r = rostos.rostos[Number(c.dataset.i)], q = recorte(r, rostos.largura, rostos.altura), lado = Math.max(q.w, q.h);
          c.getContext("2d").drawImage(img, q.x + (q.w - lado) / 2, q.y + (q.h - lado) / 2, lado, lado, 0, 0, 72, 72);
        });
        if (img.complete) pintar(); else img.addEventListener("load", pintar, { once: true });
      }
      if (rostos) marcasMostradas = true;
      const recalcular = () => {
        pessoas = escolhas ? alunosSemRosto(dosAlunos(), idsProf, professorNaFoto) : Math.max(0, (rostos?.rostos.length || 0) - (professorNaFoto ? 1 : 0));
        marcas = null;
      };
      el.querySelectorAll("[data-sel]").forEach(sel => sel.onchange = () => {
        const i = Number(sel.dataset.sel), id = sel.value;
        if (id === "exp") {
          // Experimental: o nome sai do segundo select, só com quem pode treinar nesta aula (14 dias).
          Object.assign(escolhas[i], { alunoId: "", marcado: false, convidado: { nome: "", prospectId: "", experimental: true } });
        } else if (id.startsWith("cv:")) {
          Object.assign(escolhas[i], { alunoId: "", marcado: false, convidado: { nome: escolhas[i].convidado?.experimental ? "" : escolhas[i].convidado?.nome || "" } });
        } else {
          // Um aluno só pode estar em um rosto: escolher aqui tira dos outros.
          escolhas.forEach((e, j) => { if (j !== i && id && e.alunoId === id) { e.alunoId = ""; e.marcado = false; } });
          delete escolhas[i].convidado;
          Object.assign(escolhas[i], { alunoId: id, marcado: !!id && !ehProf(id) });
        }
        recalcular(); desenhar();
        if (id === "cv:novo") el.querySelector(`[data-cnome="${i}"]`)?.focus();
        if (id === "exp") el.querySelector(`[data-exp="${i}"]`)?.focus();
      });
      // Um experimental só pode estar em um rosto: escolher aqui tira dos outros.
      el.querySelectorAll("[data-exp]").forEach(sel => sel.onchange = () => {
        const i = Number(sel.dataset.exp), p = prospects.find(x => x.id === sel.value);
        escolhas.forEach((e, j) => { if (j !== i && p && e.convidado?.prospectId === p.id) Object.assign(e.convidado, { nome: "", prospectId: "" }); });
        Object.assign(escolhas[i].convidado, { nome: p?.nome || "", prospectId: p?.id || "" });
        desenhar();
      });
      el.querySelectorAll("[data-cnome]").forEach(inp => inp.onchange = () => { escolhas[Number(inp.dataset.cnome)].convidado.nome = inp.value; desenhar(); });
      el.querySelectorAll("[data-extra]").forEach(inp => inp.onchange = () => { extras[Number(inp.dataset.extra)].nome = inp.value; desenhar(); });
      el.querySelectorAll("[data-tirar]").forEach(b => b.onclick = () => { extras.splice(Number(b.dataset.tirar), 1); desenhar(); });
      el.querySelector("#af-mais-conv").onclick = () => { extras.push({ nome: "" }); desenhar(); el.querySelector(`[data-extra="${extras.length - 1}"]`)?.focus(); };
      el.querySelectorAll("[data-mar]").forEach(c => c.onchange = () => { escolhas[Number(c.dataset.mar)].marcado = c.checked; recalcular(); desenhar(); });
      const n = el.querySelector("#af-n");
      n.onchange = () => { pessoas = Math.max(0, Math.min(80, Math.floor(Number(n.value) || 0))); pessoasDigitadas = true; marcas = null; desenhar(); };
      const prof = el.querySelector("#af-prof");
      if (prof) prof.onchange = e => { professorNaFoto = e.target.checked; recalcular(); desenhar(); };
      el.querySelectorAll("[data-a]").forEach(c => c.onchange = () => { marcas.set(c.dataset.a, c.checked); desenhar(); });
      const cxGuardar = el.querySelector("#af-guardar");
      if (cxGuardar) cxGuardar.onchange = () => { guardarFoto = cxGuardar.checked; desenhar(); };
      el.querySelector("#af-x").onclick = () => { fechar(); pronto(); };
      el.querySelector("#af-ok").onclick = async () => {
        if (vaiGuardar) {
          const registro = { turmaId: turma.id, data, foto: guardar, legenda: "", professorId: fonte.professorId || turma.professorId || "" };
          Promise.resolve().then(() => fonte.salvarFoto(registro))
            .then(() => { toast("Foto da aula guardada"); aoGuardar?.({ id: idFotoAula(turma.id, data), ...registro }); })
            .catch(e => { console.error(e); toast("Não consegui guardar a foto da aula. As presenças foram registradas."); });
        }
        el.querySelector("#af-ok").disabled = true;
        const lancar = [...novosRosto.map(alunoId => ({ alunoId, origem: "rosto" })), ...novos.map(x => ({ alunoId: x.aluno.id, origem: "foto" }))].filter(l => !jaPresente(l.alunoId));
        const convidados = convidadosFinais();
        const ok = lancar.length || convidados.length ? await fonte.registrar({ lancar, convidados }) !== false : true;
        fechar();
        if (ok && (total || convidados.length)) toast(rotuloBotao.replace("Registrar", "Registrado:"));
        if (!ok) toast("Não consegui registrar. Confira a internet e tente de novo.");
        const aprender = ok && fonte.aprender ? aprendizadosDaFoto(fonte, escolhas, rostos) : [];
        if (aprender.length) fonte.aprender(aprender)
          .then(() => toast(`Aprendi ${aprender.length === 1 ? "1 rosto" : `${aprender.length} rostos`} com esta foto`))
          .catch(e => console.error(e));
        pronto();
      };
    };
    desenhar();
    // Primeiro a foto aparece; só depois a análise ocupa o aparelho (no iPhone, começar junto deixava o quadro preto).
    const quadro = el.querySelector(".af-quadro img");
    Promise.resolve(quadro?.decode?.()).catch(() => {})
      .then(() => new Promise(ok => requestAnimationFrame(() => setTimeout(ok, 50))))
      .then(() => esperar)
      .then(() => {
        if (!carregandoRostos) return;
        carregandoRostos = false;
        if (refazer) { fonte = refazer(); cadastrados = cadastradosDe(fonte); reconhecendo = cadastrados.length > 0; }
        if (el.isConnected) desenhar();
        return new Promise(ok => requestAnimationFrame(() => setTimeout(ok, 50)));
      })
      .then(() => (reconhecendo ? descreverRostos(foto) : detectarRostos(foto))).then(r => {
      rostos = r;
      if (reconhecendo && r.rostos.length) {
        escolhas = reconhecer(r.rostos.map(x => x.descritor), cadastrados).map(x => ({ ...escolhaInicial(x, { dando: id => !!fonte.dando?.(id), alunoDoProf }), estado: x.estado, sugerido: x.alunoId || "" }));
        pessoas = alunosSemRosto(escolhas, idsProf, professorNaFoto);
      } else pessoas = Math.max(0, r.rostos.length - 1);
      marcas = null;
      if (el.isConnected) desenhar();
    }).catch(e => {
      console.error(e);
      erro = /fetch|network|Failed/i.test(String(e?.message)) ? "sem internet para baixar o detector" : "detector indisponível";
      if (el.isConnected) desenhar();
    });
  }, pronto);
}
