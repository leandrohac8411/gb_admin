// Avaliar (#avaliar/semana ou #avaliar/mes): estrelas por posição, no estilo do GB App.
// Semana: adultos que treinaram com ele na semana; estrelas só no que trabalhou + uma frase.
// Mês: crianças das turmas dele; Comportamento no tatame e Treino, cada um com comentário.
// Grava na hora (avaliacoesProfessor); o aluno, ou a família, já vê no portal.
import { esc, toast, iniciais, abrirFolha, dataCurta } from "../../aluno/ui/util.js";
import { hojeISO } from "../../logica/datas.js";
import { miniFaixa } from "../../aluno/ui/faixa.js";
import { CRITERIOS, NOMES_CRITERIOS } from "../../logica/familia.js";
import { semanaDe, posicoesDa, paraAvaliarSemana, paraAvaliarMes, avaliacaoValida, idAvaliacao, MAX_COMENTARIO } from "../../logica/avaliacao-professor.js";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
let minhas = null, pararMinhas = null, donoMinhas = null, redesenhar = () => {};

// Linha de estrelas: tocar de novo na mesma nota limpa (posição não trabalhada).
const linhaEstrelas = (grupo, chave, rotulo, n) => `<div class="av-linha"><span>${esc(rotulo)}</span>
  <div class="av-estrelas" data-g="${grupo}" data-k="${esc(chave)}" role="radiogroup" aria-label="${esc(rotulo)}">${[1, 2, 3, 4, 5].map(i =>
    `<button type="button" data-n="${i}" class="${i <= (n || 0) ? "on" : ""}" aria-label="${esc(rotulo)}: ${i} de 5" aria-pressed="${i <= (n || 0)}">★</button>`).join("")}</div></div>`;

function abrirAvaliacao(ctx, aluno, tipo, periodo, antes, aoSalvar) {
  const e = ctx.estado, kids = tipo === "mes";
  const posicoes = posicoesDa({ posicoes: e.equipe?.posicoes }, kids ? "kids" : "adulto");
  // Posição que saiu da lista da academia mas já tinha nota continua aparecendo.
  const nomes = [...posicoes, ...Object.keys(antes?.posicoes || {}).filter(p => !posicoes.includes(p))];
  const v = { posicoes: { ...(antes?.posicoes || {}) }, comportamento: { ...(antes?.comportamento || {}) } };
  abrirFolha((f, fechar) => {
    f.innerHTML = `<h3>${esc(aluno.nome)}</h3>
      <p class="muted av-quando">${kids ? `Avaliação de ${MESES[Number(periodo.slice(5)) - 1]}` : `Semana de ${esc(dataCurta(periodo))}${aluno.aulas ? ` · ${aluno.aulas} ${aluno.aulas === 1 ? "aula" : "aulas"} com você` : ""}`}</p>
      ${kids ? `<h4 class="av-bloco">Comportamento no tatame</h4>
        <div class="av-grupo">${CRITERIOS.map(c => linhaEstrelas("c", c, NOMES_CRITERIOS[c], v.comportamento[c])).join("")}</div>
        <textarea class="pp-busca av-texto" id="av-comp" maxlength="${MAX_COMENTARIO}" rows="2" placeholder="Como se comportou no mês">${esc(antes?.comentarioComportamento || "")}</textarea>
        <h4 class="av-bloco">Treino</h4>` : '<p class="av-dica">Dê estrelas só no que vocês trabalharam na semana.</p>'}
      <div class="av-grupo">${nomes.map(p => linhaEstrelas("p", p, p, v.posicoes[p])).join("")}</div>
      <textarea class="pp-busca av-texto" id="av-frase" maxlength="${MAX_COMENTARIO}" rows="2" placeholder="${kids ? "Como foi o treino no mês" : "Como foi a semana? Ex.: a guarda melhorou"}">${esc(antes?.comentario || "")}</textarea>
      <p class="aviso" id="av-erro" hidden></p>
      <div class="acoes"><button class="btn ghost" data-x>Cancelar</button><button class="btn" data-ok>Salvar</button></div>`;
    f.addEventListener("click", ev => {
      const b = ev.target.closest(".av-estrelas button"); if (!b) return;
      const box = b.parentElement, alvo = box.dataset.g === "c" ? v.comportamento : v.posicoes, k = box.dataset.k, n = Number(b.dataset.n);
      if (alvo[k] === n) delete alvo[k]; else alvo[k] = n;
      box.querySelectorAll("button").forEach(x => { const on = Number(x.dataset.n) <= (alvo[k] || 0); x.classList.toggle("on", on); x.setAttribute("aria-pressed", String(on)); });
    });
    f.querySelector("[data-x]").onclick = fechar;
    f.querySelector("[data-ok]").onclick = async ev => {
      const reg = { alunoId: aluno.id, professorId: e.eu.id, professorNome: e.eu.nome || "", tipo, periodo, posicoes: v.posicoes,
        comportamento: kids ? v.comportamento : {}, comentario: f.querySelector("#av-frase").value.trim(),
        comentarioComportamento: kids ? f.querySelector("#av-comp").value.trim() : "" };
      const erro = avaliacaoValida(reg), $e = f.querySelector("#av-erro");
      if (erro) { $e.textContent = erro; $e.hidden = false; return; }
      ev.target.disabled = true; ev.target.textContent = "Salvando…";
      try {
        await ctx.nuvem.salvarAvaliacao(reg);
        fechar(); aoSalvar({ id: idAvaliacao(reg.alunoId, periodo, reg.professorId), ...reg });
        toast(`${aluno.nome.split(" ")[0]} já pode ver a avaliação`);
      } catch (err) {
        console.error(err); ev.target.disabled = false; ev.target.textContent = "Salvar";
        $e.textContent = "Não deu para salvar agora. Tente de novo."; $e.hidden = false;
      }
    };
  });
}

export default {
  menu: "inicio",
  vivo: true,
  montar(el, [modo], ctx) {
    const e = ctx.estado, hoje = hojeISO(), mes = modo === "mes";
    const tipo = mes ? "mes" : "semana", periodo = mes ? hoje.slice(0, 7) : semanaDe(hoje);
    // As avaliações dele (para saber quem já foi avaliado e reabrir com as notas), guardadas entre as telas.
    if (donoMinhas !== e.eu.id) {
      pararMinhas?.(); minhas = null; donoMinhas = e.eu.id;
      try {
        pararMinhas = ctx.nuvem.ouvirMinhasAvaliacoes(e.eu.id, l => { minhas = l; redesenhar(); },
          err => { console.warn("avaliações indisponíveis", err?.code || err); minhas = minhas || []; redesenhar(); });
      } catch (err) { console.warn(err); minhas = []; }
    }
    function desenhar() {
      const feitas = minhas || [];
      const lista = mes ? paraAvaliarMes(e, hoje, feitas) : paraAvaliarSemana(e, hoje, feitas);
      const ok = lista.filter(a => a.feita).length;
      el.innerHTML = `<div class="pp-aula-top"><a class="pp-voltar" href="#inicio">‹ Início</a></div>
        <h2 class="av-titulo">Avaliações</h2>
        <div class="av-abas" role="tablist"><a role="tab" href="#avaliar/semana" class="${mes ? "" : "on"}" aria-selected="${!mes}">Adultos · semana</a><a role="tab" href="#avaliar/mes" class="${mes ? "on" : ""}" aria-selected="${mes}">Kids · mês</a></div>
        <p class="av-resumo">${mes ? `${MESES[Number(hoje.slice(5, 7)) - 1][0].toUpperCase()}${MESES[Number(hoje.slice(5, 7)) - 1].slice(1)}` : `Semana de ${esc(dataCurta(periodo))}`}${lista.length ? ` · <b>${ok} de ${lista.length}</b> ${lista.length === 1 ? "avaliado" : "avaliados"}` : ""}</p>
        ${minhas == null ? '<p class="muted pp-vazio">Carregando…</p>' : lista.length ? `<div class="pp-lista">${lista.map(a => `<button class="pp-cham av-aluno${a.feita ? " on" : ""}" data-id="${esc(a.id)}">
            <span class="pp-av">${esc(iniciais(a.nome))}</span>
            <span class="pp-cham-nome"><b>${esc(a.nome)}</b><span class="pp-etqs">${miniFaixa(a.faixa || "branca", mes)}${mes ? "" : `<small class="muted">${a.aulas} ${a.aulas === 1 ? "aula" : "aulas"}</small>`}</span></span>
            <span class="av-estado">${a.feita ? "Avaliado" : "Avaliar"}</span></button>`).join("")}</div>`
        : `<p class="muted pp-vazio">${mes ? "Nenhuma criança treinou com você nos últimos 30 dias." : "Ninguém treinou com você esta semana ainda."}</p>`}`;
      el.querySelectorAll("[data-id]").forEach(b => b.onclick = () => {
        const a = lista.find(x => x.id === b.dataset.id);
        const antes = (minhas || []).find(x => x.alunoId === a.id && x.tipo === tipo && x.periodo === periodo);
        abrirAvaliacao(ctx, a, tipo, periodo, antes, reg => { minhas = [...(minhas || []).filter(x => x.id !== reg.id), reg]; desenhar(); });
      });
    }
    // Só a tela aberta redesenha quando as avaliações chegam.
    redesenhar = () => { if (el.isConnected && !document.querySelector(".folha")) desenhar(); };
    desenhar();
    return () => { redesenhar = () => {}; };
  }
};
