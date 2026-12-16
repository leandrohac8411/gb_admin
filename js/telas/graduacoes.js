// Graduações: abas Adultos | Kids, quem está apto (aulas + tempo; kids também idade), distribuição por faixa,
// graduar, passar de Kids para Adultos e histórico.
import { esc, perguntar, toast, dataLonga } from "../ui/util.js";
import { faixaSVG, nomeFaixa, faixasDe, CORES_FAIXA, corBase } from "../ui/faixa.js";
import { hojeISO } from "../logica/datas.js";
import { aptidao, regrasDe, mesesEntre, idadeEm, passaParaAdulto, REGRAS, REGRAS_KIDS, progressoGraduacao, graduarAluno, grausDoAluno, mesesMinimosKids } from "../logica/graduacao.js";
import { cabecalho, pessoa, faixaCelula, porId, aba, daAba, abasCategoria, ligarAbas, anosTexto, estrelas } from "./comum.js";
import { mediaComportamento } from "../logica/familia.js";
import { abrirFormAluno } from "./alunos.js";
import { presencasQueContam } from "../logica/aula-livre.js";
import { soMensalidades } from "../logica/taxa-matricula.js";

const estado = { aba: "Aptos", sel: new Set() };

function situacao(a, apt, hoje) {
  const R = regrasDe(a), kids = a.categoria === "kids";
  if (a.faixa === "preta") return '<span class="pill">Faixa preta</span>';
  if (passaParaAdulto(a, hoje)) return '<span class="pill alerta">Passa para Adultos</span>';
  if (apt.tipo === "faixa") return `<span class="pill ok">Apto à ${nomeFaixa(apt.proximaFaixa).toLowerCase()}</span>`;
  if (apt.tipo === "grau") return `<span class="pill ok">Apto ao ${a.graus + 1}º grau</span>`;
  if (apt.faltamAulas) return `<span class="pill">Faltam ${apt.faltamAulas} aulas</span>`;
  if ((Number(a.graus) || 0) >= grausDoAluno(a)) {
    const lista = faixasDe(a.categoria), prox = lista[lista.indexOf(a.faixa) + 1];
    if (!prox) return '<span class="pill">Última faixa kids</span>';
    const minMeses = kids ? mesesMinimosKids(a.faixa) : null;
    if (kids && mesesEntre(a.desdeFaixa, hoje) < minMeses) return `<span class="pill alerta">Aguardando tempo (${mesesEntre(a.desdeFaixa, hoje)}/${minMeses} meses)</span>`;
    if (kids) return `<span class="pill alerta">Aguardando idade (${idadeEm(a.nascimento, hoje) ?? "?"}/${R.idadeMin[corBase(prox)]} anos)</span>`;
  }
  return apt.dataPrevista ? `<span class="pill alerta">Previsto para ${dataLonga(apt.dataPrevista)}</span>` : '<span class="pill alerta">Aguardando tempo</span>';
}

// Ao virar adulto, faixa kids vira branca (ou azul se já é verde) — regra simplificada da vitrine.
const faixaAdulta = f => (corBase(f) === "verde" ? "azul" : "branca");

export default {
  titulo: "Graduações",
  montar(el, params, ctx) {
    const { store } = ctx, d = store.dados, hoje = hojeISO(), kids = aba() === "kids", R = kids ? REGRAS_KIDS : REGRAS;
    const ativos = d.alunos.filter(a => a.status === "ativo" && daAba(a));
    const lista = ativos.map(a => ({ a, apt: aptidao(a, presencasQueContam(d), hoje) }));
    const aptos = lista.filter(x => x.apt.tipo).sort((x, y) => (x.apt.tipo === "faixa" ? -1 : 0) - (y.apt.tipo === "faixa" ? -1 : 0) || y.apt.aulas - x.apt.aulas);
    const viramAdultos = kids ? ativos.filter(a => passaParaAdulto(a, hoje)) : [];
    const faixas = faixasDe(aba());
    const porFaixa = faixas.map(f => [f, ativos.filter(a => a.faixa === f).length]);
    const maxF = Math.max(1, ...porFaixa.map(([, n]) => n));
    const alunos = porId(d.alunos);
    const regraTexto = kids
      ? `Regra kids: grau mensal (${R.mesesPorGrau === 1 ? "a cada mês" : `a cada ${R.mesesPorGrau} meses`}, com pelo menos ${R.aulasPorGrau} aula${R.aulasPorGrau === 1 ? "" : "s"} no período); troca de faixa com todos os graus (5 na branca e na cinza e branca, com ${R.mesesMinFaixa} meses na faixa; 11 nas demais, com ${R.mesesMinFaixaLonga} meses) e idade mínima da cor (cinza ${R.idadeMin.cinza}, amarela ${R.idadeMin.amarela}, laranja ${R.idadeMin.laranja}, verde ${R.idadeMin.verde} anos).`
      : `Regra adulto: o tempo de cada faixa (${["branca", "azul", "roxa", "marrom"].map(f => `${f} ${R.mesesFaixa[f]} meses`).join(", ")}) é dividido em 4 graus + a troca de faixa, com as aulas proporcionais (base de ${R.treinosPorSemana} treinos por semana, ${R.folgaPct}% de folga para recesso e feriados).`;

    const cartaoVirarAdulto = viramAdultos.length ? `<div class="card" style="border-color:#f0d39a;background:#fffaf0">
        <div class="card-cab"><div><h3>Passam para Adultos</h3><small>completaram ${REGRAS_KIDS.idadeAdulto} anos</small></div></div>
        <div class="vira-adultos">${viramAdultos.map(a => `<div class="vira-adulto">${pessoa(a, `${anosTexto(idadeEm(a.nascimento, hoje))} · ${nomeFaixa(a.faixa)}`)}
          <div class="promo">${faixaSVG(a.faixa, a.graus, { mini: true, kids: true })}<span class="seta">→</span>${faixaSVG(faixaAdulta(a.faixa), 0, { mini: true, kids: false })}<small>${nomeFaixa(faixaAdulta(a.faixa))} adulto</small></div>
          <button class="btn peq" data-adulto="${esc(a.id)}">Passar para Adultos</button></div>`).join("")}</div></div>` : "";

    const conteudo = estado.aba === "Aptos"
      ? (aptos.length ? `<div class="grade3">${aptos.map(({ a, apt }) => {
          const nova = apt.tipo === "faixa" ? { faixa: apt.proximaFaixa, graus: 0 } : { faixa: a.faixa, graus: a.graus + 1 };
          return `<div class="card apto${estado.sel.has(a.id) ? " sel" : ""}" style="display:flex;flex-direction:column;gap:12px">
            <div class="apto-topo"><a href="#aluno/${encodeURIComponent(a.id)}">${pessoa(a, `${kids ? `${anosTexto(idadeEm(a.nascimento, hoje))} · ` : ""}${apt.aulas} aulas desde ${dataLonga(a.ultimaGraduacao)}`)}</a>
              <label class="check sel-um" title="Selecionar ${esc(a.nome)}"><input type="checkbox" data-sel="${esc(a.id)}"${estado.sel.has(a.id) ? " checked" : ""} aria-label="Selecionar ${esc(a.nome)}"></label></div>
            <div class="promo">${faixaSVG(a.faixa, a.graus, { kids: a.categoria === "kids" })}<span class="seta">→</span>${faixaSVG(nova.faixa, nova.graus, { kids: a.categoria === "kids" })}</div>
            ${kids ? (() => { const m = mediaComportamento(d.avaliacoes || [], a.id); return m == null ? '<small class="muted">Sem avaliação de comportamento</small>'
              : `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><small class="muted">Comportamento</small>${estrelas(m)}<b style="font-size:13px">${String(m).replace(".", ",")}</b>${m < 3 ? '<span class="pill alerta">abaixo de 3</span>' : ""}</div>`; })() : ""}
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">${situacao(a, apt, hoje)}
              <button class="btn peq" data-graduar="${esc(a.id)}">${apt.tipo === "faixa" ? "Trocar faixa" : "Dar grau"}</button></div></div>`;
        }).join("")}</div>
        <div class="barra-sel">
          <label class="check"><input type="checkbox" id="sel-todos"${aptos.every(x => estado.sel.has(x.a.id)) ? " checked" : ""}> Selecionar todos</label>
          <span class="muted" id="sel-conta"></span>
          <button class="btn" id="grad-sel">Graduar selecionados</button></div>` : `<div class="card vazio">Ninguém apto agora. ${regraTexto}</div>`)
      : estado.aba === "Todos"
      ? `<div class="card">${lista.length ? `<table class="tabela resp"><thead><tr><th>${kids ? "Criança" : "Aluno"}</th><th>Faixa</th><th>Aulas p/ próximo grau</th><th>Situação</th></tr></thead><tbody>${lista
          .sort((x, y) => faixas.indexOf(y.a.faixa) - faixas.indexOf(x.a.faixa) || y.a.graus - x.a.graus || x.a.nome.localeCompare(y.a.nome, "pt-BR"))
          .map(({ a, apt }) => `<tr class="clica" data-id="${esc(a.id)}"><td class="cheia">${pessoa(a, kids ? anosTexto(idadeEm(a.nascimento, hoje)) : "")}</td><td>${faixaCelula(a)}</td>
            <td style="min-width:140px">${a.faixa === "preta" ? "—" : `${(pg => `<div class="progresso ${apt.faltamAulas ? "" : "ok"}"><i style="width:${Math.min(100, Math.round(pg.feitas / (pg.necessarias || 1) * 100))}%"></i></div><small class="muted">${Math.min(pg.feitas, pg.necessarias)}/${pg.necessarias}</small>`)(progressoGraduacao(a, apt))}`}</td>
            <td>${situacao(a, apt, hoje)}</td></tr>`).join("")}</tbody></table>` : `<div class="vazio">Nenhum aluno ativo nesta aba.</div>`}</div>`
      : (() => {
          const hist = [...d.graduacoes].filter(g => alunos[g.alunoId] && daAba(alunos[g.alunoId])).sort((x, y) => y.data.localeCompare(x.data)).slice(0, 40);
          return `<div class="card">${hist.length ? `<div class="lista">${hist.map(g => `<div>${faixaSVG(g.faixa, g.graus, { mini: true, kids: alunos[g.alunoId].categoria === "kids" })}<div class="cresce"><b>${esc(alunos[g.alunoId].nome)}</b><small>${nomeFaixa(g.faixa)}${g.graus ? ` · ${g.graus}º grau` : ""}</small></div><span class="muted">${dataLonga(g.data)}</span></div>`).join("")}</div>`
            : `<div class="vazio">Nenhuma graduação registrada.</div>`}</div>`;
        })();

    el.innerHTML = cabecalho("Graduações", regraTexto) + abasCategoria(d) + cartaoVirarAdulto +
      `<div class="grade2">
        <div class="card"><div class="card-cab"><h3>${kids ? "Crianças" : "Alunos"} ativos por faixa</h3><small>${ativos.length} ativos</small></div>
          <div class="dist">${porFaixa.map(([f, n]) => `<div class="linha"${kids ? ' style="grid-template-columns:120px 1fr 34px"' : ""}><span>${nomeFaixa(f)}</span><div class="trilho"><i style="width:${Math.round(n / maxF * 100)}%;background:${CORES_FAIXA[f]}${f.includes("-") ? `;background-image:linear-gradient(transparent 38%,${f.endsWith("branca") ? "#fff" : "#111"} 38% 62%,transparent 62%)` : ""}"></i></div><span>${n}</span></div>`).join("")}</div></div>
        <div class="kpis kpis2">
          <div class="kpi destaque"><div class="kpi-top"><span>Aptos agora</span></div><b>${aptos.length}</b><small>${aptos.filter(x => x.apt.tipo === "faixa").length} para troca de faixa</small></div>
          <div class="kpi"><div class="kpi-top"><span>Graduações no ano</span></div><b>${d.graduacoes.filter(g => g.data.startsWith(hoje.slice(0, 4)) && alunos[g.alunoId] && daAba(alunos[g.alunoId])).length}</b><small>graus e faixas em ${hoje.slice(0, 4)}</small></div>
        </div>
      </div>
      <div class="chips seg" id="sub-abas">${["Aptos", "Todos", "Histórico"].map(t => `<button class="chip${estado.aba === t ? " on" : ""}" data-sub="${t}">${t}${t === "Aptos" ? ` · ${aptos.length}` : ""}</button>`).join("")}</div>
      ${conteudo}`;

    ligarAbas(el, ctx);
    el.querySelectorAll("[data-sub]").forEach(b => b.onclick = () => { estado.aba = b.dataset.sub; ctx.redesenhar(); });
    el.querySelectorAll("tr[data-id]").forEach(tr => tr.onclick = () => ctx.ir(`aluno/${encodeURIComponent(tr.dataset.id)}`));
    el.querySelectorAll("[data-graduar]").forEach(b => b.onclick = async () => {
      const a = d.alunos.find(x => x.id === b.dataset.graduar), apt = aptidao(a, presencasQueContam(d), hoje);
      if (!apt.tipo) return;
      const texto = apt.tipo === "faixa" ? `${a.nome} passa para a faixa ${nomeFaixa(apt.proximaFaixa).toLowerCase()}.` : `${a.nome} recebe o ${a.graus + 1}º grau na faixa ${nomeFaixa(a.faixa).toLowerCase()}.`;
      if (!await perguntar("Confirmar graduação?", texto, "Graduar", "Cancelar")) return;
      if (!graduarAluno(d, a, { tipo: apt.tipo, proxima: apt.proximaFaixa }, hoje)) return;
      estado.sel.delete(a.id);
      store.salvar(); toast(`Parabéns, ${a.nome.split(" ")[0]}! 🥋`); ctx.redesenhar();
    });

    // Seleção: marcar vários aptos e graduar todos de uma vez.
    const contar = () => {
      const n = aptos.filter(x => estado.sel.has(x.a.id)).length, conta = el.querySelector("#sel-conta"), btn = el.querySelector("#grad-sel");
      if (!btn) return;
      conta.textContent = n ? `${n} selecionado${n === 1 ? "" : "s"}` : "Marque quem vai graduar";
      btn.disabled = !n; btn.textContent = n ? `Graduar ${n} selecionado${n === 1 ? "" : "s"}` : "Graduar selecionados";
      el.querySelector("#sel-todos").checked = n === aptos.length;
    };
    el.querySelectorAll("[data-sel]").forEach(c => c.onchange = () => {
      if (c.checked) estado.sel.add(c.dataset.sel); else estado.sel.delete(c.dataset.sel);
      c.closest(".apto")?.classList.toggle("sel", c.checked); contar();
    });
    el.querySelector("#sel-todos")?.addEventListener("change", e => {
      aptos.forEach(x => { if (e.target.checked) estado.sel.add(x.a.id); else estado.sel.delete(x.a.id); });
      el.querySelectorAll("[data-sel]").forEach(c => { c.checked = e.target.checked; c.closest(".apto")?.classList.toggle("sel", c.checked); });
      contar();
    });
    el.querySelector("#grad-sel")?.addEventListener("click", async () => {
      const escolhidos = aptos.filter(x => estado.sel.has(x.a.id));
      if (!escolhidos.length) return;
      const faixasN = escolhidos.filter(x => x.apt.tipo === "faixa").length, grausN = escolhidos.length - faixasN;
      const nomes = escolhidos.map(x => x.a.nome.split(" ")[0]);
      const texto = `${faixasN ? `${faixasN} troca${faixasN === 1 ? "" : "s"} de faixa` : ""}${faixasN && grausN ? " e " : ""}${grausN ? `${grausN} grau${grausN === 1 ? "" : "s"}` : ""}: ${nomes.slice(0, 8).join(", ")}${nomes.length > 8 ? ` e mais ${nomes.length - 8}` : ""}. A ficha de cada um muda e entra no histórico.`;
      if (!await perguntar(`Graduar ${escolhidos.length} aluno${escolhidos.length === 1 ? "" : "s"}?`, texto, "Graduar", "Cancelar")) return;
      const feitos = escolhidos.filter(x => graduarAluno(d, x.a, { tipo: x.apt.tipo, proxima: x.apt.proximaFaixa }, hoje)).length;
      estado.sel.clear();
      store.salvar(); toast(`${feitos} graduaç${feitos === 1 ? "ão registrada" : "ões registradas"} 🥋`); ctx.redesenhar();
    });
    contar();
    el.querySelectorAll("[data-adulto]").forEach(b => b.onclick = async () => {
      const a = d.alunos.find(x => x.id === b.dataset.adulto), nova = faixaAdulta(a.faixa);
      if (!await perguntar("Passar para Adultos?", `${a.nome} sai das turmas kids e começa como faixa ${nova} na turma de adultos. O plano passa para Mensal.`, "Passar", "Cancelar")) return;
      const mensal = d.planos.find(p => p.id === "Mensal");
      Object.assign(a, { categoria: "adulto", faixa: nova, graus: 0, desdeFaixa: hoje, ultimaGraduacao: hoje, plano: mensal?.id || a.plano, valor: mensal?.valor ?? a.valor });
      delete a.aulasAnteriores;
      d.graduacoes.push({ alunoId: a.id, data: hoje, faixa: nova, graus: 0 });
      soMensalidades(d.mensalidades).filter(m => m.alunoId === a.id && !m.pagoEm && m.competencia >= hoje.slice(0, 7)).forEach(m => { m.valor = a.valor; });
      store.salvar(); ctx.redesenhar();
      // Saiu do login da família: o cadastro abre para o e-mail, o CPF e o endereço dele.
      toast(`${a.nome.split(" ")[0]} agora treina com os adultos e passa a ter o próprio login no portal: cadastre o e-mail, o CPF e o endereço.`);
      abrirFormAluno(store, a, () => ctx.redesenhar());
    });
  }
};
