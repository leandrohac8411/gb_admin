// "Como a turma saiu": o feedback da aula que o professor deu, só com os totais (sem nome de aluno).
// Vem pronto no espelho dele (portalProfessor.feedback), já com 1 avaliação.
import { esc } from "../../aluno/ui/util.js";
import { precisaRevisar } from "../../logica/feedback-aula.js";

const NIVEL = { 1: "tranquila", 3: "puxada", 5: "muito pesada" };
const pct = (n, total) => (total ? Math.round((n / total) * 1000) / 10 : 0);

export function feedbackHTML(f) {
  if (!f) return `<section class="card pp-feedback"><b>Como a turma saiu</b>
    <p class="muted" style="margin:0">Nenhum aluno avaliou esta aula ainda. Aparece quando eles avaliam a aula no diário.</p></section>`;
  const [nivel, votos] = Object.entries(f.dificuldade || {}).sort((a, b) => b[1] - a[1])[0] || [];
  const linha = t => {
    const total = t.bem + t.asvezes + t.nao;
    return `<div class="pp-fb-tec"><div class="pp-fb-nome"><b>${esc(t.nome)}</b>${precisaRevisar(t) ? '<span class="pp-fb-revisar">revisar</span>' : ""}
        <small>${t.bem} saiu · ${t.asvezes} às vezes · ${t.nao} não</small></div>
      <div class="pp-fb-barra" aria-hidden="true"><i class="bem" style="width:${pct(t.bem, total)}%"></i><i class="asvezes" style="width:${pct(t.asvezes, total)}%"></i><i class="nao" style="width:${pct(t.nao, total)}%"></i></div></div>`;
  };
  return `<section class="card pp-feedback"><div class="pp-fb-topo"><b>Como a turma saiu</b><small class="muted">${f.respostas} ${f.respostas === 1 ? "avaliou" : "avaliaram"} · sem nomes</small></div>
    ${f.tecnicas.length ? f.tecnicas.map(linha).join("") : '<p class="muted" style="margin:0">Ninguém marcou técnica nesta aula.</p>'}
    ${votos ? `<p class="pp-fb-dif">Aula <b>${NIVEL[nivel]}</b> ${f.respostas === 1 ? "para quem avaliou" : "para a maioria"}</p>` : ""}</section>`;
}
