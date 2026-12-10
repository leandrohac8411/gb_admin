// "Como a turma saiu": o feedback da aula que o professor deu, só com os totais e os comentários (sem nome de aluno).
// Vem pronto no espelho dele (portalProfessor.feedback), já com 1 avaliação.
import { esc } from "../../aluno/ui/util.js";
import { precisaRevisar, NOTAS } from "../../logica/feedback-aula.js";

const pct = (n, total) => (total ? Math.round((n / total) * 1000) / 10 : 0);
const virgula = n => n.toFixed(1).replace(".", ",");

export function feedbackHTML(f) {
  if (!f) return `<section class="card pp-feedback"><b>Como a turma saiu</b>
    <p class="muted" style="margin:0">Nenhum aluno avaliou esta aula ainda. Aparece quando eles avaliam a aula no diário.</p></section>`;
  const notas = f.notas || {}, comNota = NOTAS.reduce((s, n) => s + (notas[n.valor] || 0), 0);
  const linha = t => {
    const total = t.bem + t.asvezes + t.nao;
    return `<div class="pp-fb-tec"><div class="pp-fb-nome"><b>${esc(t.nome)}</b>${precisaRevisar(t) ? '<span class="pp-fb-revisar">revisar</span>' : ""}
        <small>${t.bem} saiu · ${t.asvezes} às vezes · ${t.nao} não</small></div>
      <div class="pp-fb-barra" aria-hidden="true"><i class="bem" style="width:${pct(t.bem, total)}%"></i><i class="asvezes" style="width:${pct(t.asvezes, total)}%"></i><i class="nao" style="width:${pct(t.nao, total)}%"></i></div></div>`;
  };
  const media = f.media != null ? `<div class="pp-fb-media"><b class="pp-fb-nota nota-n${Math.round(f.media)}">Nota ${virgula(f.media)}</b><small class="muted">de 5 (5 = tranquila, 1 = muito difícil)</small></div>
    <div class="pp-fb-notas">${NOTAS.map(n => `<div class="pp-fb-nota-col" title="${n.nome}"><span class="pp-fb-nota-n">${notas[n.valor] || 0}</span>
      <i class="nota-n${n.valor}" style="height:${comNota ? Math.max(4, pct(notas[n.valor] || 0, comNota)) : 4}%"></i><small>${n.valor}</small></div>`).join("")}</div>` : "";
  const dificil = f.dificil?.length ? `<div class="pp-fb-bloco"><b>O que foi difícil</b><ul class="pp-fb-lista">${f.dificil.map(d => `<li><span>${esc(d.nome)}</span><em>${d.n}</em></li>`).join("")}</ul></div>` : "";
  // Comentários começam fechados: só o número; um toque abre todos, um embaixo do outro.
  const nComent = f.comentarios?.length || 0;
  const comentarios = nComent ? `<details class="pp-fb-coments">
    <summary>💬 ${nComent} ${nComent === 1 ? "comentário" : "comentários"}<span class="pp-fb-ver">ler</span></summary>
    <div class="pp-fb-bloco">${f.comentarios.map(c => `<blockquote class="pp-fb-coment">${esc(c)}</blockquote>`).join("")}</div></details>` : "";
  return `<section class="card pp-feedback"><div class="pp-fb-topo"><b>Como a turma saiu</b><small class="muted">${f.respostas} ${f.respostas === 1 ? "avaliou" : "avaliaram"} · sem nomes</small></div>
    ${media}
    ${f.tecnicas.length ? f.tecnicas.map(linha).join("") : ""}
    ${dificil}${comentarios}</section>`;
}
