// Aula (#aula/turmaId/data): temas, assunto extra, alunos com etiquetas e a foto da aula.
// Sem foto: tira a foto e confere a presença (mesma análise do painel). Com foto: mostra e compartilha.
import { esc, toast, fotoSegura, iniciais } from "../../aluno/ui/util.js";
import { comprimirImagem } from "../../foto.js";
import { fonteDoProfessor } from "../../logica/fonte-foto.js";
import { diaSemana, hojeISO } from "../../logica/datas.js";
import { feedbackHTML } from "./feedback.js";
import { cabAula, temasHTML, etiquetasHTML, legendaDaAula, assuntoExtra, passarAula, editarAula } from "./comum.js";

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
    const deOlho = daTurma.filter(a => !presentes.has(a.id) && a.status === "ativo" && (a.etiquetas || []).some(x => x === "graduar" || x === "aniversario"))
      .sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"));
    const aluno = a => `<div class="pp-aluno"><span class="pp-av">${esc(iniciais(a.nome))}</span><div><b>${esc(a.nome)}</b><span class="pp-etqs">${etiquetasHTML(a.etiquetas)}</span></div></div>`;
    el.innerHTML = `<a class="pp-voltar" href="#inicio">‹ Voltar</a>
      <section class="card pp-prox">${cabAula(aula)}
        ${aula.turma?.livre ? `<p class="pp-assunto"><b>Aula livre:</b> tire a foto e marque quem estava; fica registrado, mas não conta como presença.</p>` : ""}
        <small class="muted">${minha ? "Aula sua" : aula.professorId ? `Professor: ${esc(e.nomeProfessor(aula.professorId))}` : "Aula em aberto"}</small>
        ${temasHTML(e, aula)}
        ${assunto ? `<p class="pp-assunto"><b>Assunto extra:</b> ${esc(assunto)}</p>` : ""}
        ${minha ? `<div class="pp-acoes"><button class="btn ghost peq" id="pp-passar">Passar aula</button><button class="btn ghost peq" id="pp-editar">Editar aula</button><button class="btn ghost peq" id="pp-assunto-b">Assunto extra</button></div>` : ""}
      </section>
      ${minha && aula.data <= hojeISO() ? feedbackHTML(e.espelho.feedback?.[aula.id]) : ""}
      <section class="card pp-foto" id="pp-foto"><p class="muted" style="margin:0">Procurando a foto da aula…</p></section>
      <h3 class="pp-sec">Presentes (${lista.length})</h3>
      ${lista.length ? `<div class="pp-lista">${lista.map(aluno).join("")}</div>` : '<p class="muted pp-vazio">Ninguém com presença ainda. Tire a foto da aula.</p>'}
      ${deOlho.length ? `<h3 class="pp-sec">Fique de olho</h3><div class="pp-lista">${deOlho.map(aluno).join("")}</div>` : ""}`;
    el.querySelector("#pp-passar")?.addEventListener("click", () => passarAula(ctx, aula, () => ctx.irPara("agenda")));
    el.querySelector("#pp-assunto-b")?.addEventListener("click", () => assuntoExtra(ctx, aula));
    el.querySelector("#pp-editar")?.addEventListener("click", () => editarAula(ctx, aula));

    let vivo = true;
    const $foto = el.querySelector("#pp-foto");
    const semFoto = () => {
      $foto.innerHTML = `<b>Foto da aula</b><p class="muted" style="margin:0">Tire a foto da turma: o app reconhece os rostos, você confere e a presença vai para a academia.</p>
        <label class="btn pp-camera">${CAMERA}<span>Tirar a foto</span><input type="file" accept="image/*" capture="environment" id="pp-arq" hidden></label>`;
      // Modelo de rosto: já prepara ao abrir (se o aparelho já baixou) e no toque em "Tirar a foto".
      import("../../rostos.js").then(m => m.prepararSeJaUsado()).catch(() => {});
      $foto.querySelector("#pp-arq").onclick = () => import("../../rostos.js").then(m => m.prepararReconhecimento()).catch(() => {});
      $foto.querySelector("#pp-arq").onchange = async ev => {
        const arq = ev.target.files?.[0]; ev.target.value = "";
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
        abrirAnalise(fonte, aula.turma, aula.data, analise, () => {}, { guardar, aoGuardar: reg => { if (vivo) comFoto(reg.foto); } });
      };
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
