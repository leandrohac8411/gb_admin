// "Como a turma saiu": o feedback da aula que o professor deu, só com os totais e os comentários (sem nome de aluno).
// Vem pronto no espelho dele (portalProfessor.feedback), já com 1 avaliação.
import { esc } from "../../aluno/ui/util.js";
import { NOTAS } from "../../logica/feedback-aula.js";

const pct = (n, total) => (total ? Math.round((n / total) * 1000) / 10 : 0);
const virgula = n => n.toFixed(1).replace(".", ",");

// Versão 3 (cores do sistema): nota com frase e comparação com a aula anterior, uma barra só para as notas,
// "Revisar na próxima aula" com a técnica que menos saiu (abaixo de 60%), técnicas pela % que saiu (pior primeiro,
// 3 à vista e o resto em "Ver todas") e comentários fechados com um deles à mostra. Mesmo tamanho com 3 ou 100 respostas.
const PCT_REVISAR = 60, VISIVEIS = 3;
const pctSaiu = t => { const tot = t.bem + t.asvezes + t.nao; return tot ? Math.round((t.bem / tot) * 100) : 0; };
const frase = m => (m >= 4 ? "Aula tranquila" : m >= 3 ? "Aula na medida" : "Aula puxada");
const ICONE_REVISAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/></svg>';

function comparacao(f) {
  if (f.anterior == null || f.media == null) return "";
  const dif = Math.round((f.media - f.anterior) * 10) / 10;
  if (!dif) return '<span class="pp-fb-trend">igual à última aula</span>';
  return `<span class="pp-fb-trend${dif < 0 ? " cai" : ""}">${dif > 0 ? "▲" : "▼"} ${virgula(Math.abs(dif))} desde a última aula</span>`;
}

export function feedbackHTML(f) {
  if (!f) return `<section class="card pp-feedback"><b>Como a turma saiu</b>
    <p class="muted" style="margin:0">Nenhum aluno avaliou esta aula ainda. Aparece quando eles avaliam a aula no diário.</p></section>`;
  const notas = f.notas || {}, comNota = NOTAS.reduce((s, n) => s + (notas[n.valor] || 0), 0);
  const media = f.media != null ? `<div class="pp-fb-hero"><div class="pp-fb-media-n"><b>${virgula(f.media)}</b><small>de 5</small></div>
      <div><b class="pp-fb-frase">${frase(f.media)}</b>${comparacao(f)}</div></div>
    <div class="pp-fb-dist" aria-label="Notas: ${[5, 4, 3, 2, 1].map(v => `${v}: ${notas[v] || 0}`).join(", ")}">${[5, 4, 3, 2, 1].filter(v => notas[v]).map(v =>
      `<i class="n${v}" style="width:${pct(notas[v], comNota)}%" title="nota ${v}: ${notas[v]}"></i>`).join("")}</div>
    <div class="pp-fb-extremos"><span>tranquila</span><span>muito difícil</span></div>` : "";
  const tecs = [...(f.tecnicas || [])].sort((a, b) => pctSaiu(a) - pctSaiu(b) || a.nome.localeCompare(b.nome, "pt-BR"));
  const pior = tecs[0] && pctSaiu(tecs[0]) < PCT_REVISAR ? tecs[0] : null;
  const revisar = pior ? `<div class="pp-fb-revisar-cx"><span class="pp-fb-revisar-ic">${ICONE_REVISAR}</span><div><small>Revisar na próxima aula</small>
      <b>${esc(pior.nome)}</b><span>só ${pctSaiu(pior)}% conseguiu fazer</span></div></div>` : "";
  const linha = t => {
    const total = t.bem + t.asvezes + t.nao, p = pctSaiu(t);
    return `<div class="pp-fb-tec"><em class="${p < PCT_REVISAR ? "baixo" : ""}">${p}<small>%</small></em><div><b>${esc(t.nome)}</b>
      <div class="pp-fb-barra" title="${t.bem} saiu · ${t.asvezes} às vezes · ${t.nao} não"><i class="bem" style="width:${pct(t.bem, total)}%"></i><i class="asvezes" style="width:${pct(t.asvezes, total)}%"></i><i class="nao" style="width:${pct(t.nao, total)}%"></i></div></div></div>`;
  };
  const tecnicas = tecs.length ? `<div class="pp-fb-sec"><b>Técnicas da aula</b><small class="muted">% que saiu</small></div>
    ${tecs.slice(0, VISIVEIS).map(linha).join("")}
    ${tecs.length > VISIVEIS ? `<details class="pp-fb-mais"><summary>Ver todas as técnicas (${tecs.length})</summary>${tecs.slice(VISIVEIS).map(linha).join("")}</details>` : ""}
    <div class="pp-fb-leg"><span><i class="bem"></i>saiu</span><span><i class="asvezes"></i>às vezes</span><span><i class="nao"></i>não saiu</span></div>` : "";
  const dificil = f.dificil?.length ? `<div class="pp-fb-bloco"><b>O que foi difícil</b><ul class="pp-fb-lista">${f.dificil.map(d => `<li><span>${esc(d.nome)}</span><em>${d.n}</em></li>`).join("")}</ul></div>` : "";
  // Comentários começam fechados: o número e um deles à mostra; um toque abre todos, um embaixo do outro.
  const nComent = f.comentarios?.length || 0;
  const comentarios = nComent ? `<details class="pp-fb-coments">
    <summary>💬 ${nComent} ${nComent === 1 ? "comentário" : "comentários"}<span class="pp-fb-ver">${nComent === 1 ? "ler" : "ler todos"}</span><q class="pp-fb-previa">${esc(f.comentarios[0])}</q></summary>
    <div class="pp-fb-bloco">${f.comentarios.map(c => `<blockquote class="pp-fb-coment">${esc(c)}</blockquote>`).join("")}</div></details>` : "";
  return `<section class="card pp-feedback"><div class="pp-fb-topo"><b>Como a turma saiu</b><small class="muted">${f.respostas} ${f.respostas === 1 ? "avaliou" : "avaliaram"} · sem nomes</small></div>
    ${media}${revisar}${tecnicas}${dificil}${comentarios}</section>`;
}
