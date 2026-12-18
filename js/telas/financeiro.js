// Financeiro: mensalidades por mês, totais, marcar como pago e novos lançamentos.
import { esc, abrirFolha, toast, dataLonga, perguntar } from "../ui/util.js";
import { reais, anelClaroSVG, competenciaTexto, somarMeses, csv } from "../ui/util-admin.js";
import { hojeISO, dataValida } from "../logica/datas.js";
import { resumoFinanceiro, statusMensalidade } from "../logica/financeiro.js";
import { icone } from "../menu.js";
import { cabecalho, pessoa, porId, PILL_STATUS, aba, daAba, abasCategoria, ligarAbas } from "./comum.js";
import { fluxoDoMes, CATEGORIAS_DESPESA } from "../logica/caixa.js";
import { valorReais } from "../logica/regras-cadastro.js";
import { formaPadrao, noCartaoRecorrente } from "../logica/cobranca.js";
import { resumoFechamento, despesasDoFechamento, mesFechado, trocarProfessor, marcarContar } from "../logica/fechamento.js";
import { mesesCobertos, coberturaDe, cobertosNoMes, ultimoPagamento, valorSugerido, problemaNoLancamento, montarLancamento } from "../logica/lancamento.js";
import { ehTaxaMatricula, ROTULO_TAXA } from "../logica/taxa-matricula.js";
import { pixDaMensalidade } from "../logica/portal-financeiro.js";
import { svgQR } from "../logica/qrcode.js";
import { mensagemDeCobranca } from "../logica/modelos.js";
import { botaoWhats } from "../ui/whats.js";
import { notasDoMes, resumoDasNotas, textoDaNota, planilhaDasNotas, marcarEmitida, desmarcarEmitida, marcarVariasEmitidas } from "../logica/notas-fiscais.js";

const estado = { comp: null, filtro: "Todos", visao: "Mensalidades" };
const FORMAS = ["Pix", "Crédito", "Débito", "Dinheiro", "Cartão recorrente"];
// Balcão: a baixa em um toque (a maquininha é a que a academia quiser; o sistema só registra a forma).
export const FORMAS_BALCAO = ["Pix", "Crédito", "Débito", "Dinheiro"];

export function abrirPagamento(store, m, aluno, aoSalvar) {
  const hoje = hojeISO();
  let forma = formaPadrao(aluno, store.dados.planos);
  abrirFolha((el, fechar) => {
    el.innerHTML = `<h3>Marcar como pago</h3><p class="muted" style="margin:0">${esc(aluno?.nome || "")} · ${ehTaxaMatricula(m) ? ROTULO_TAXA : competenciaTexto(m.competencia)} · <b>${reais(m.valor)}</b></p>
      <div class="field"><label for="p-data">Pago em</label><input class="input" type="date" id="p-data" value="${hoje}" max="${hoje}"></div>
      <div class="field"><label>Forma</label><div class="chips">${FORMAS.map(f => `<button type="button" class="chip${f === forma ? " on" : ""}" data-f="${f}">${f}</button>`).join("")}</div></div>
      <p class="aviso" id="p-erro" hidden></p>
      <div class="acoes"><button class="btn ghost" id="p-cancelar">Cancelar</button><button class="btn" id="p-ok">Confirmar</button></div>`;
    el.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { forma = b.dataset.f; el.querySelectorAll("[data-f]").forEach(c => c.classList.toggle("on", c === b)); });
    el.querySelector("#p-cancelar").onclick = fechar;
    el.querySelector("#p-ok").onclick = () => {
      const data = el.querySelector("#p-data").value;
      if (!dataValida(data) || data > hoje) { const e = el.querySelector("#p-erro"); e.textContent = "Data de pagamento inválida."; e.hidden = false; return; }
      Object.assign(m, { pagoEm: data, forma });
      store.salvar(); fechar(); toast("Pagamento registrado"); aoSalvar();
    };
  });
}

// Mensalidade aberta pela página do aluno: valor, situação e, se ainda não foi paga, o Pix (QR code para o
// aluno ler ali no balcão e o copia e cola), "Marcar como pago" e a cobrança no WhatsApp.
export function abrirMensalidade(store, m, aluno, aoSalvar) {
  const hoje = hojeISO(), d = store.dados, st = statusMensalidade(m, hoje);
  const codigo = m.pagoEm ? "" : pixDaMensalidade(d.config?.pix, m, aluno?.nome || "");
  const cobrar = !m.pagoEm && aluno ? mensagemDeCobranca(aluno, d, hoje) : null;
  const dias = st === "atrasado" ? Math.round((Date.parse(hoje) - Date.parse(m.vencimento)) / 864e5) : 0;
  abrirFolha((el, fechar) => {
    el.innerHTML = `<h3>${ehTaxaMatricula(m) ? ROTULO_TAXA : `Mensalidade de ${competenciaTexto(m.competencia)}`}</h3>
      <div class="mf-topo"><div><b class="mf-valor">${reais(m.valor)}</b><small>${esc(aluno?.nome || "")}</small></div>${PILL_STATUS[st]}</div>
      <p class="muted" style="margin:0">${m.pagoEm ? `Pago em ${dataLonga(m.pagoEm)}${m.forma ? ` · ${esc(m.forma)}` : ""}`
        : st === "atrasado" ? `Venceu em ${dataLonga(m.vencimento)}, há ${dias} ${dias === 1 ? "dia" : "dias"}.` : `Vence em ${dataLonga(m.vencimento)}.`}</p>
      ${m.pagoEm ? "" : codigo ? `<div class="mf-pix">${svgQR(codigo)}<div><b>Pix de ${reais(m.valor)}</b><small>O aluno lê o QR code no app do banco. Se preferir, copie o código e mande para ele.</small>
          <button class="btn sec peq" id="mf-copiar">Copiar Pix copia e cola</button></div></div>`
        : `<p class="aviso" style="background:var(--soft);color:var(--muted2)">Para gerar o QR code do Pix aqui, cadastre a chave Pix em Configurações.</p>`}
      ${m.pagoEm ? "" : `<div class="mf-receber"><b>Recebeu agora? Toque na forma</b>
        <div class="mf-formas">${FORMAS_BALCAO.map(f => `<button type="button" class="btn sec" data-receber="${f}">${f}</button>`).join("")}</div>
        <button type="button" class="link" id="mf-pagar">Pagou em outro dia</button></div>`}
      <div class="acoes mf-acoes">${cobrar ? botaoWhats(cobrar.telefone, codigo ? `${cobrar.texto}\n\nPix copia e cola:\n${codigo}` : cobrar.texto, "Cobrar no WhatsApp") : ""}
        ${m.pagoEm === hoje ? '<button class="btn ghost" id="mf-desfazer">Desfazer pagamento</button>' : ""}${m.pagoEm ? '<button class="btn" id="mf-fechar">Fechar</button>' : ""}</div>`;
    el.querySelector("#mf-fechar")?.addEventListener("click", fechar);
    el.querySelector("#mf-pagar")?.addEventListener("click", () => { fechar(); abrirPagamento(store, m, aluno, aoSalvar); });
    // Um toque: pago hoje, na forma escolhida. A folha reabre já paga, com "Desfazer" para o toque errado.
    el.querySelectorAll("[data-receber]").forEach(b => b.onclick = () => {
      Object.assign(m, { pagoEm: hoje, forma: b.dataset.receber });
      store.salvar(); fechar(); toast(`Pago ${{ Pix: "no Pix", Crédito: "no crédito", Débito: "no débito", Dinheiro: "em dinheiro" }[b.dataset.receber]} ✓`); aoSalvar();
      abrirMensalidade(store, m, aluno, aoSalvar);
    });
    el.querySelector("#mf-desfazer")?.addEventListener("click", () => {
      delete m.pagoEm; delete m.forma;
      store.salvar(); fechar(); toast("Pagamento desfeito"); aoSalvar();
    });
    el.querySelector("#mf-copiar")?.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(codigo); toast("Pix copiado"); } catch { toast("Não deu para copiar neste navegador"); }
    });
  });
}

// Novo lançamento: mostra o plano e o costume do aluno, deixa escolher a que plano o pagamento se refere
// (um trimestral cobre 3 meses), a forma, se já foi pago e se o aluno passa a usar o plano novo.
function abrirLancamento(store, comp, aoSalvar) {
  const d = store.dados, hoje = hojeISO(), ativos = d.alunos.filter(a => a.status === "ativo" && daAba(a)).sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"));
  const planoDe = id => d.planos.find(p => p.id === id);
  const textoMeses = (c, n) => mesesCobertos({ competencia: c, meses: n }).map(x => competenciaTexto(x)).join(", ");
  let forma = null;
  abrirFolha((el, fechar) => {
    el.innerHTML = `<h3>Novo lançamento</h3><p class="muted" style="margin:0">Mensalidade de ${competenciaTexto(comp)}</p>
      <form class="campos" novalidate>
        <div class="field cheio"><label for="l-aluno">Aluno</label><select class="input" id="l-aluno">${ativos.map(a => `<option value="${esc(a.id)}">${esc(a.nome)}</option>`).join("")}</select></div>
        <div class="cheio lanc-aluno" id="l-info"></div>
        <div class="field cheio"><label for="l-plano">Referente a</label><select class="input" id="l-plano"></select><small class="muted" id="l-cobre"></small></div>
        <div class="field"><label for="l-venc">Vencimento</label><input class="input" type="date" id="l-venc"></div>
        <div class="field"><label for="l-valor">Valor (R$)</label><input class="input" type="number" inputmode="decimal" min="1" step="0.01" id="l-valor"></div>
        <div class="field cheio"><label>Forma de pagamento</label><div class="chips" id="l-formas">${FORMAS.map(f => `<button type="button" class="chip" data-forma="${f}">${f}</button>`).join("")}</div></div>
        <div class="cheio lanc-pago"><label class="check"><input type="checkbox" id="l-pago"> Já foi pago em</label><input class="input" type="date" id="l-pagoem" value="${hoje}" max="${hoje}" disabled></div>
        <label class="check cheio" id="l-trocar-caixa" hidden><input type="checkbox" id="l-trocar"> <span id="l-trocar-txt"></span></label>
        <p class="aviso cheio" id="l-erro" hidden></p>
        <div class="acoes cheio"><button type="button" class="btn ghost" id="l-cancelar">Cancelar</button><button class="btn" type="submit">Lançar</button></div>
      </form>`;
    const $ = s => el.querySelector(s), sel = $("#l-aluno"), selPlano = $("#l-plano"), valor = $("#l-valor"), erro = $("#l-erro");
    const aluno = () => d.alunos.find(a => a.id === sel.value);
    const marcarForma = f => { forma = f; el.querySelectorAll("[data-forma]").forEach(b => b.classList.toggle("on", b.dataset.forma === f)); };
    const atualizarPlano = () => {
      const a = aluno(), p = planoDe(selPlano.value), n = Math.max(1, Number(p?.meses) || 1);
      valor.value = valorSugerido(a, p) || "";
      $("#l-cobre").textContent = n > 1 ? `Cobre ${textoMeses(comp, n)}.` : "";
      const outro = p && p.id !== a?.plano;
      $("#l-trocar-caixa").hidden = !outro;
      $("#l-trocar").checked = false;
      $("#l-trocar-txt").textContent = outro ? `Passar a usar o ${p.nome} daqui para frente (hoje: ${planoDe(a.plano)?.nome || a.plano})` : "";
    };
    const atualizarAluno = () => {
      const a = aluno();
      if (!a) return;
      const p = planoDe(a.plano), ult = ultimoPagamento(d.mensalidades, a.id), cob = coberturaDe(d.mensalidades, a.id, comp);
      const dia = String(a.vencimentoDia || d.config.vencimentoPadrao || 10).padStart(2, "0");
      $("#l-info").innerHTML = `<div><span>Plano atual</span><b>${esc(p?.nome || a.plano || "—")} · ${reais(a.valor)}${(p?.meses || 1) > 1 ? ` a cada ${p.meses} meses` : "/mês"}${a.valorCombinado ? " · valor combinado" : ""}</b></div>
        <div><span>Vencimento</span><b>dia ${Number(dia)}</b></div>
        <div><span>Cobrança</span><b>${noCartaoRecorrente(a, d.planos) ? "Cartão de crédito recorrente" : "Pix, dinheiro ou cartão na hora"}</b></div>
        <div><span>Último pagamento</span><b>${ult ? `${competenciaTexto(ult.competencia)}${(ult.meses || 1) > 1 ? ` (${ult.meses} meses)` : ""} · ${reais(ult.valor)}${ult.forma ? ` · ${esc(ult.forma)}` : ""}` : "nenhum ainda"}</b></div>
        ${cob ? `<p class="aviso" style="margin:4px 0 0">${competenciaTexto(comp)} já está pago pelo lançamento de ${competenciaTexto(cob.competencia)} (${cob.meses} meses).</p>` : ""}`;
      selPlano.innerHTML = d.planos.filter(x => (x.ativo || x.id === a.plano) && (x.id === "Kids") === (a.categoria === "kids")).map(x => `<option value="${esc(x.id)}"${x.id === a.plano ? " selected" : ""}>${esc(x.nome)} · ${reais(x.valor)}${(x.meses || 1) > 1 ? ` (${x.meses} meses)` : ""}</option>`).join("");
      $("#l-venc").value = `${comp}-${dia}`;
      marcarForma(formaPadrao(a, d.planos));
      atualizarPlano();
    };
    sel.onchange = atualizarAluno; selPlano.onchange = atualizarPlano;
    el.querySelectorAll("[data-forma]").forEach(b => b.onclick = () => marcarForma(b.dataset.forma));
    $("#l-pago").onchange = e => { $("#l-pagoem").disabled = !e.target.checked; };
    $("#l-cancelar").onclick = fechar;
    atualizarAluno();
    el.querySelector("form").onsubmit = e => {
      e.preventDefault();
      const a = aluno(), p = planoDe(selPlano.value), venc = $("#l-venc").value, v = valorReais(valor.value, 100000);
      const pago = $("#l-pago").checked, pagoEm = $("#l-pagoem").value;
      const falha = !a ? "Escolha o aluno." : !p ? "Escolha a que plano se refere." : !dataValida(venc) ? "Vencimento inválido."
        : v == null ? "Informe um valor entre R$ 0,01 e R$ 100.000 (no máximo 2 casas para os centavos)."
        : pago && (!dataValida(pagoEm) || pagoEm > hoje) ? "Data de pagamento inválida."
        : problemaNoLancamento(d.mensalidades, a.id, comp, p.meses);
      if (falha) { erro.textContent = falha; erro.hidden = false; return; }
      d.mensalidades.push(montarLancamento({ id: store.novoId("m"), alunoId: a.id, competencia: comp, vencimento: venc, valor: v, plano: p, pagoEm: pago ? pagoEm : null, forma }));
      // Troca o plano na ficha: o valor do aluno passa a ser o lançado (diferente do plano = valor combinado).
      if ($("#l-trocar").checked) Object.assign(a, { plano: p.id, valor: v, valorCombinado: v !== Number(p.valor) });
      store.salvar(); fechar();
      toast(`${pago ? "Lançado e pago" : "Mensalidade lançada"}${(p.meses || 1) > 1 ? ` · cobre ${p.meses} meses` : ""}`); aoSalvar();
    };
  });
}

function abrirDespesa(store, comp, aoSalvar) {
  const hoje = hojeISO(), padrao = comp === hoje.slice(0, 7) ? hoje : `${comp}-05`;
  abrirFolha((el, fechar) => {
    el.innerHTML = `<h3>Nova despesa</h3><form class="campos" novalidate>
      <div class="field cheio"><label for="dp-desc">Descrição</label><input class="input" id="dp-desc" placeholder="Ex.: conta de luz"></div>
      <div class="field"><label for="dp-cat">Categoria</label><select class="input" id="dp-cat">${CATEGORIAS_DESPESA.map(c => `<option>${c}</option>`).join("")}</select></div>
      <div class="field"><label for="dp-valor">Valor (R$)</label><input class="input" type="number" min="0.01" step="0.01" inputmode="decimal" id="dp-valor"></div>
      <div class="field"><label for="dp-data">Data</label><input class="input" type="date" id="dp-data" value="${padrao}"></div>
      <label class="check" style="align-self:end"><input type="checkbox" id="dp-pago"${padrao <= hoje ? " checked" : ""}> Já foi paga</label>
      <p class="aviso cheio" id="dp-erro" hidden></p>
      <div class="acoes cheio"><button type="button" class="btn ghost" id="dp-x">Cancelar</button><button class="btn">Lançar</button></div></form>`;
    el.querySelector("#dp-x").onclick = fechar;
    el.querySelector("form").onsubmit = e => {
      e.preventDefault();
      const descricao = el.querySelector("#dp-desc").value.trim(), valor = valorReais(el.querySelector("#dp-valor").value, 10000000), data = el.querySelector("#dp-data").value;
      const erro = msg => { const x = el.querySelector("#dp-erro"); x.textContent = msg; x.hidden = false; };
      if (descricao.length < 3) return erro("Descreva a despesa.");
      if (valor == null) return erro("Informe um valor entre R$ 0,01 e R$ 10.000.000 (no máximo 2 casas para os centavos).");
      if (!dataValida(data)) return erro("Data inválida.");
      store.dados.despesas.push({ id: store.novoId("dp"), data, categoria: el.querySelector("#dp-cat").value, descricao, valor, pago: el.querySelector("#dp-pago").checked });
      store.salvar(); fechar(); toast("Despesa lançada"); aoSalvar();
    };
  });
}

function fluxoDeCaixa(el, ctx, comp, hoje, kpi) {
  const { store } = ctx, d = store.dados, f = fluxoDoMes(d, comp);
  const meses = [somarMeses(comp, -2), somarMeses(comp, -1), comp].map(c => ({ c, ...fluxoDoMes(d, c) }));
  const max = Math.max(1, ...meses.flatMap(m => [m.entradas, m.saidas]));
  const despesas = d.despesas.filter(x => x.data.startsWith(comp)).sort((a, b) => a.data.localeCompare(b.data));
  return `<div class="kpis lista-m">
      ${kpi("Entradas", reais(f.entradas), "mensalidades pagas no mês", "destaque")}
      ${kpi("Saídas", reais(f.saidas), `${despesas.length} despesas`)}
      ${kpi("Saldo do mês", reais(f.saldo), f.saldo >= 0 ? "sobrou no caixa" : "faltou no caixa", f.saldo < 0 ? "ruim" : "")}
      ${kpi("A pagar", reais(f.saidas - f.saidasPagas), "despesas em aberto")}
    </div>
    <div class="grade2">
      <div class="card"><div class="card-cab"><h3>Entradas × saídas</h3><small>últimos 3 meses</small></div>
        <div class="barras duplas">${meses.map(m => `<div class="col"><div class="par"><div class="bar ent" style="height:${Math.round(m.entradas / max * 100)}%"><i>${Math.round(m.entradas / 1000)}k</i></div>
          <div class="bar sai" style="height:${Math.round(m.saidas / max * 100)}%"><i>${Math.round(m.saidas / 1000)}k</i></div></div><small>${competenciaTexto(m.c).split(" ")[0].slice(0, 3)}</small></div>`).join("")}</div>
        <div class="legenda"><span><i class="ent"></i>Entradas</span><span><i class="sai"></i>Saídas</span></div></div>
      <div class="card"><div class="card-cab"><h3>Para onde vai o dinheiro</h3><small>${competenciaTexto(comp)}</small></div>
        ${f.porCategoria.length ? `<div class="dist valores">${f.porCategoria.map(c => `<div class="linha"><span>${esc(c.categoria)}</span><div class="trilho"><i style="width:${Math.round(c.valor / f.saidas * 100)}%;background:var(--red)"></i></div><span style="min-width:70px;text-align:right">${reais(c.valor)}</span></div>`).join("")}</div>`
          : `<div class="vazio">Nenhuma despesa neste mês.</div>`}</div>
    </div>
    <div class="card"><div class="card-cab"><h3>Despesas de ${competenciaTexto(comp).toLowerCase()}</h3><button class="btn peq" id="nova-despesa">${icone("financeiro")}Nova despesa</button></div>
      ${despesas.length ? `<table class="tabela resp"><thead><tr><th>Despesa</th><th>Categoria</th><th>Data</th><th class="num">Valor</th><th>Status</th><th></th></tr></thead><tbody>${despesas.map(x => `<tr>
        <td class="cheia"><b>${esc(x.descricao)}</b></td><td>${esc(x.categoria)}</td><td data-l="Data:">${dataLonga(x.data)}</td><td class="num"><b>${reais(x.valor)}</b></td>
        <td>${x.pago ? '<span class="pill ok">Paga</span>' : x.data < hoje ? '<span class="pill ruim">Vencida</span>' : '<span class="pill alerta">A pagar</span>'}</td>
        <td class="num">${x.pago ? "" : `<button class="btn sec peq" data-paga="${esc(x.id)}">Marcar paga</button> `}<button class="btn sec peq" data-del="${esc(x.id)}" aria-label="Excluir ${esc(x.descricao)}">Excluir</button></td></tr>`).join("")}</tbody></table>`
        : `<div class="vazio">Nenhuma despesa lançada neste mês.</div>`}</div>`;
}

const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const diaCurto = iso => { const [a, m, dd] = iso.split("-").map(Number); return `${DIAS[new Date(Date.UTC(a, m - 1, dd)).getUTCDay()]} ${String(dd).padStart(2, "0")}/${String(m).padStart(2, "0")}`; };

// Fechamento dos professores: aulas dadas no mês × valor por aula. Exceções (quem deu, contar aula vazia) em aulasDadas.
function professoresDoMes(ctx, comp, hoje, kpi) {
  const d = ctx.store.dados, r = resumoFechamento(d, comp, hoje), fechado = mesFechado(d.despesas, comp);
  const profs = [...(d.professores || [])].sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"));
  const nomeProf = id => profs.find(p => p.id === id)?.nome || "Sem professor";
  const dadas = r.aulas.filter(a => a.contou), vazias = r.aulas.filter(a => !a.contou);
  const linha = a => {
    const sel = `<select class="input fc-quem" data-quem="${esc(a.id)}" aria-label="Quem deu a aula de ${diaCurto(a.data)}"${fechado ? " disabled" : ""}>
      ${profs.map(p => `<option value="${esc(p.id)}"${p.id === a.professorId ? " selected" : ""}>${esc(p.nome)}${p.id === a.professorDaTurma ? " (da turma)" : ""}</option>`).join("")}</select>`;
    return `<div class="fc-aula${a.contou ? "" : " vazia"}"><span class="fc-dia">${diaCurto(a.data)} · ${esc(a.horario || "")}</span>
      <span class="fc-turma">${esc(a.programa || "Aula")}<small class="muted">${a.alunos ? `${a.alunos} aluno${a.alunos === 1 ? "" : "s"}` : "sem alunos"}${a.professorId !== a.professorDaTurma ? " · substituição" : ""}</small></span>
      ${a.contou ? sel : ""}
      ${!a.alunos && !fechado ? `<button class="btn sec peq" data-contar="${esc(a.id)}" data-v="${a.contou ? "0" : "1"}">${a.contou ? "Não contar" : "Contar"}</button>` : ""}</div>`;
  };
  const bloco = p => `<details class="fc-prof"><summary><b>${esc(p.nome)}</b>
      <span class="fc-conta">${p.aulas} aula${p.aulas === 1 ? "" : "s"}${p.semValor ? ' <span class="pill alerta">sem valor por aula</span>' : ` × ${reais(p.valorAula)}`}</span>
      <b class="fc-total">${reais(p.total)}</b></summary>
      <div class="fc-aulas">${dadas.filter(a => a.professorId === p.professorId).map(linha).join("")}</div></details>`;
  const semValor = r.professores.filter(p => p.semValor);
  return `<div class="kpis lista-m">
      ${kpi("Total a pagar", reais(r.total), `${r.professores.length} professor${r.professores.length === 1 ? "" : "es"}`, "destaque")}
      ${kpi("Aulas dadas", String(dadas.length), "com presença ou contadas")}
      ${kpi("Sem alunos", String(vazias.length), "não entram na conta")}
    </div>
    <div class="card">
      <div class="card-cab"><h3>Professores · ${competenciaTexto(comp).toLowerCase()}</h3>
        ${fechado ? `<span class="fc-fechado"><span class="pill ok">Mês fechado</span> <button class="btn sec peq" id="reabrir">Reabrir</button></span>`
          : `<button class="btn peq" id="fechar"${r.total > 0 ? "" : " disabled"}>Fechar o mês</button>`}</div>
      <p class="muted" style="margin:0 0 10px">${fechado ? "As despesas deste fechamento estão no Fluxo de caixa. Para mudar alguma aula, reabra o mês."
        : "Conta cada aula com presença registrada para o professor da turma. Abra o professor para trocar quem deu a aula."}</p>
      ${semValor.length ? `<p class="aviso">Sem valor por aula: ${semValor.map(p => esc(p.nome)).join(", ")}. Cadastre em Gestão › Professores.</p>` : ""}
      ${r.semProfessor ? `<p class="aviso">${r.semProfessor} aula${r.semProfessor === 1 ? "" : "s"} sem professor na turma: não entra${r.semProfessor === 1 ? "" : "m"} na conta.</p>` : ""}
      ${r.professores.length ? r.professores.map(bloco).join("") : `<div class="vazio">Nenhuma aula dada neste mês ainda.</div>`}
    </div>
    ${vazias.length ? `<div class="card"><details class="fc-prof"><summary><b>Aulas sem alunos</b><span class="fc-conta">${vazias.length} aula${vazias.length === 1 ? "" : "s"} · não entram na conta</span></summary>
      <div class="fc-aulas">${vazias.map(linha).join("")}</div></details></div>` : ""}`;
}

function ligarProfessores(el, ctx, comp, hoje) {
  const { store } = ctx, d = store.dados;
  el.querySelectorAll("[data-quem]").forEach(s => s.onchange = () => { trocarProfessor(d, s.dataset.quem, s.value); store.salvar(); toast("Aula atualizada"); ctx.redesenhar(); });
  el.querySelectorAll("[data-contar]").forEach(b => b.onclick = () => { marcarContar(d, b.dataset.contar, b.dataset.v === "1"); store.salvar(); ctx.redesenhar(); });
  el.querySelector("#fechar")?.addEventListener("click", async () => {
    const r = resumoFechamento(d, comp, hoje), lista = r.professores.filter(p => p.total > 0);
    if (!await perguntar("Fechar o mês?", `Lança ${lista.length} despesa${lista.length === 1 ? "" : "s"} "Professores" (a pagar) somando ${reais(r.total)}.`, "Fechar o mês", "Cancelar")) return;
    d.despesas.push(...despesasDoFechamento(r, comp, p => store.novoId(p)));
    store.salvar(); toast("Mês fechado"); ctx.redesenhar();
  });
  el.querySelector("#reabrir")?.addEventListener("click", async () => {
    const doFech = d.despesas.filter(x => x.fechamento === comp), pagas = doFech.filter(x => x.pago).length;
    if (!await perguntar("Reabrir o mês?", `Remove ${doFech.length} despesa${doFech.length === 1 ? "" : "s"} do fechamento${pagas ? ` (${pagas} já marcada${pagas === 1 ? "" : "s"} como paga${pagas === 1 ? "" : "s"})` : ""}.`, "Reabrir", "Cancelar")) return;
    d.despesas = d.despesas.filter(x => x.fechamento !== comp);
    store.salvar(); toast("Mês reaberto"); ctx.redesenhar();
  });
}

// Notas fiscais: as pagas no mês (pela data do pagamento), com o tomador, o CPF e a descrição pronta.
function notasFiscais(d, comp, kpi) {
  const linhas = notasDoMes(d, comp), r = resumoDasNotas(linhas);
  return `<div class="kpis lista-m">
      ${kpi("A emitir", String(r.aEmitir), `${reais(r.valorAEmitir)} em notas`, r.aEmitir ? "destaque" : "")}
      ${kpi("Emitidas", String(r.emitidas), `de ${linhas.length} pagamentos no mês`)}
      ${kpi("Sem CPF", String(r.semCpf), r.semCpf ? "cadastre na ficha antes de emitir" : "todos com CPF", r.semCpf ? "ruim" : "")}
    </div>
    <div class="card"><div class="card-cab"><h3>Pagamentos de ${esc(competenciaTexto(comp))}</h3>
      ${linhas.length ? `<button class="btn sec peq" id="nf-csv">${icone("documentos")}Baixar planilha do mês</button>` : ""}</div>
      ${r.aEmitir > 1 ? `<label class="check nf-todos"><input type="checkbox" id="nf-todos"> Selecionar todas a emitir (${r.aEmitir})</label>` : ""}
      ${linhas.length ? `<div class="lista nf-lista">${linhas.map(l => `<div class="${l.nota ? "nf-ok" : ""}">${l.nota ? "" : `<input type="checkbox" class="nf-sel" data-nf-sel="${esc(l.id)}" aria-label="Escolher ${esc(l.tomador.nome)}">`}<div class="cresce">
          <b>${esc(l.tomador.nome)} ${l.semCpf ? `<a class="pill alerta" href="#aluno/${encodeURIComponent(l.alunoId)}">sem CPF</a>` : `<small class="nf-cpf">${esc(l.tomador.cpf)}</small>`}</b>
          <small>${esc(l.descricao)}</small>
          <small>${reais(l.valor)} · pago em ${esc(dataLonga(l.pagoEm))}${l.forma ? ` · ${esc(l.forma)}` : ""}${l.nota ? ` · <b class="nf-num">nota ${l.nota.numero ? `nº ${esc(l.nota.numero)}` : "emitida"}</b>` : ""}</small></div>
          <div class="nf-acoes"><button class="btn sec peq" data-nf-copiar="${esc(l.id)}">Copiar dados</button>
          ${l.nota ? `<button class="btn ghost peq" data-nf-desfazer="${esc(l.id)}">Desfazer</button>` : `<button class="btn peq" data-nf-emitir="${esc(l.id)}">Marcar emitida</button>`}</div></div>`).join("")}</div>`
      : '<div class="vazio">Nenhuma mensalidade paga neste mês.</div>'}
      <div class="nf-barra" id="nf-barra" hidden><span id="nf-qtd"></span><button class="btn ghost peq" id="nf-limpar">Limpar</button><button class="btn peq" id="nf-lote">Marcar emitidas</button></div>
    </div>`;
}
function ligarNotas(el, store, comp, redesenhar) {
  const d = store.dados, linhas = notasDoMes(d, comp), linha = id => linhas.find(l => l.id === id), mens = id => d.mensalidades.find(m => m.id === id);
  el.querySelector("#nf-csv")?.addEventListener("click", () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv(planilhaDasNotas(linhas))], { type: "text/csv;charset=utf-8" }));
    a.download = `notas-fiscais-${comp}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast("Planilha baixada");
  });
  el.querySelectorAll("[data-nf-copiar]").forEach(b => b.onclick = async () => {
    const l = linha(b.dataset.nfCopiar);
    try { await navigator.clipboard.writeText(textoDaNota(l)); toast(l.semCpf ? "Copiado, mas falta o CPF na ficha" : "Dados copiados"); }
    catch { toast("Não deu para copiar neste navegador"); }
  });
  el.querySelectorAll("[data-nf-emitir]").forEach(b => b.onclick = () => {
    const l = linha(b.dataset.nfEmitir);
    abrirFolha((f, fechar) => {
      f.innerHTML = `<h3>Nota emitida</h3><p class="muted" style="margin:0">${esc(l.tomador.nome)} · ${reais(l.valor)}</p>
        <div class="field"><label for="nf-num">Número da nota <small class="muted">(opcional)</small></label><input class="input" id="nf-num" inputmode="numeric" maxlength="30"></div>
        <div class="acoes"><button class="btn ghost" id="nf-x">Cancelar</button><button class="btn" id="nf-ok">Marcar emitida</button></div>`;
      f.querySelector("#nf-x").onclick = fechar;
      f.querySelector("#nf-ok").onclick = () => { marcarEmitida(mens(l.id), f.querySelector("#nf-num").value, hojeISO()); store.salvar(); fechar(); toast("Nota marcada como emitida"); redesenhar(); };
    });
  });
  // Várias de uma vez: escolhe nas caixas (ou todas) e marca sem número.
  const caixas = [...el.querySelectorAll("[data-nf-sel]")], todos = el.querySelector("#nf-todos"), barra = el.querySelector("#nf-barra");
  const escolhidas = () => caixas.filter(c => c.checked).map(c => c.dataset.nfSel);
  const atualizar = () => {
    const n = escolhidas().length;
    barra.hidden = !n;
    el.querySelector("#nf-qtd").textContent = n === 1 ? "1 nota escolhida" : `${n} notas escolhidas`;
    if (todos) { todos.checked = n === caixas.length; todos.indeterminate = n > 0 && n < caixas.length; }
  };
  caixas.forEach(c => c.onchange = atualizar);
  if (todos) todos.onchange = () => { caixas.forEach(c => { c.checked = todos.checked; }); atualizar(); };
  el.querySelector("#nf-limpar").onclick = () => { caixas.forEach(c => { c.checked = false; }); atualizar(); };
  el.querySelector("#nf-lote").onclick = async () => {
    const ids = escolhidas();
    if (!await perguntar(`Marcar ${ids.length === 1 ? "1 nota" : `${ids.length} notas`} como emitida${ids.length === 1 ? "" : "s"}?`, "Ficam sem número. Dá para pôr o número depois, desfazendo e marcando de novo.", "Marcar", "Cancelar")) return;
    const n = marcarVariasEmitidas(d.mensalidades, ids, hojeISO());
    store.salvar(); toast(n === 1 ? "1 nota marcada como emitida" : `${n} notas marcadas como emitidas`); redesenhar();
  };
  el.querySelectorAll("[data-nf-desfazer]").forEach(b => b.onclick = async () => {
    if (!await perguntar("Desmarcar a nota?", "Ela volta para a lista de notas a emitir.", "Desmarcar", "Cancelar")) return;
    desmarcarEmitida(mens(b.dataset.nfDesfazer)); store.salvar(); toast("Nota desmarcada"); redesenhar();
  });
}

export default {
  titulo: "Financeiro",
  montar(el, params, ctx) {
    const { store } = ctx, d = store.dados, hoje = hojeISO();
    if (!estado.comp) estado.comp = hoje.slice(0, 7);
    const comp = estado.comp;
    const kpi = (rotulo, valor, sub, classe = "") => `<div class="kpi ${classe}"><div class="kpi-top"><span>${rotulo}</span></div><b${String(valor).length > 6 ? ' class="longo"' : ""}>${String(valor).replace(/^R\$\s?/, '<span class="moeda">R$</span>')}</b><small>${sub}</small></div>`;
    const seletorMes = `<div class="card seletor-mes">
        <div class="sm-mes"><button class="btn sec peq" id="ant" aria-label="Mês anterior">‹</button>
          <div class="sm-nome"><b>${competenciaTexto(comp)}</b>${comp !== hoje.slice(0, 7) ? `<button class="link" id="atual">Voltar ao mês atual</button>` : ""}</div>
          <button class="btn sec peq" id="prox" aria-label="Próximo mês">›</button></div>
        <div class="chips seg seg2 sm-visao">${["Mensalidades", "Fluxo de caixa", "Professores", "Notas fiscais"].map(v => `<button class="chip${estado.visao === v ? " on" : ""}" data-visao="${v}">${v}</button>`).join("")}</div>
      </div>`;
    const ligarComum = () => {
      el.querySelector("#ant").onclick = () => { estado.comp = somarMeses(comp, -1); ctx.redesenhar(); };
      el.querySelector("#prox").onclick = () => { estado.comp = somarMeses(comp, 1); ctx.redesenhar(); };
      el.querySelector("#atual")?.addEventListener("click", () => { estado.comp = hoje.slice(0, 7); ctx.redesenhar(); });
      el.querySelectorAll("[data-visao]").forEach(b => b.onclick = () => { estado.visao = b.dataset.visao; ctx.redesenhar(); });
    };

    if (estado.visao === "Professores") {
      el.innerHTML = cabecalho("Financeiro", "Fechamento do mês: aulas dadas × valor por aula de cada professor.") + seletorMes + professoresDoMes(ctx, comp, hoje, kpi);
      ligarComum(); ligarProfessores(el, ctx, comp, hoje);
      return;
    }

    if (estado.visao === "Notas fiscais") {
      el.innerHTML = cabecalho("Financeiro", "Mensalidades pagas no mês, prontas para emitir a nota no Emissor Nacional (gov.br) ou mandar ao contador.") + seletorMes + notasFiscais(d, comp, kpi);
      ligarComum(); ligarNotas(el, store, comp, ctx.redesenhar);
      return;
    }

    if (estado.visao === "Fluxo de caixa") {
      el.innerHTML = cabecalho("Financeiro", "Entradas e saídas da academia toda (valores fictícios).") + seletorMes + fluxoDeCaixa(el, ctx, comp, hoje, kpi);
      ligarComum();
      el.querySelector("#nova-despesa").onclick = () => abrirDespesa(store, comp, ctx.redesenhar);
      el.querySelectorAll("[data-paga]").forEach(b => b.onclick = () => { const x = d.despesas.find(y => y.id === b.dataset.paga); x.pago = true; store.salvar(); toast("Despesa paga"); ctx.redesenhar(); });
      el.querySelectorAll("[data-del]").forEach(b => b.onclick = async () => {
        const x = d.despesas.find(y => y.id === b.dataset.del);
        if (!await perguntar("Excluir despesa?", `${x.descricao} · ${reais(x.valor)}`, "Excluir", "Cancelar")) return;
        d.despesas = d.despesas.filter(y => y !== x); store.salvar(); toast("Despesa excluída"); ctx.redesenhar();
      });
      return;
    }

    const alunosAba = d.alunos.filter(daAba), alunos = porId(d.alunos), ids = new Set(alunosAba.filter(a => a.status === "ativo").map(a => a.id));
    const r = resumoFinanceiro(d.mensalidades, alunosAba, comp, hoje);
    const emAtraso = d.mensalidades.filter(m => ids.has(m.alunoId) && statusMensalidade(m, hoje) === "atrasado");
    const doMes = d.mensalidades.filter(m => m.competencia === comp && ids.has(m.alunoId));
    // Quem pagou um plano de mais meses (trimestral...) num mês anterior e está coberto neste.
    const cobertos = cobertosNoMes(d.mensalidades, comp).filter(x => ids.has(x.alunoId) && alunos[x.alunoId]);
    const visiveis = (estado.filtro === "Em atraso (todos os meses)" ? emAtraso
      : doMes.filter(m => estado.filtro === "Todos" || statusMensalidade(m, hoje) === estado.filtro.toLowerCase()))
      .sort((x, y) => x.vencimento.localeCompare(y.vencimento) || (alunos[x.alunoId]?.nome || "").localeCompare(alunos[y.alunoId]?.nome || "", "pt-BR"));
    const kids = aba() === "kids";

    el.innerHTML = cabecalho("Financeiro", "Mensalidades e recebimentos (valores fictícios).", `<button class="btn" id="lancar">${icone("financeiro")}Novo lançamento</button>`) +
      seletorMes + abasCategoria(d) +
      `<div class="resumo-fin">
        <div class="kpis lista-m">
          ${kpi("Previsto", reais(r.previsto), `${doMes.length} mensalidades`)}
          ${kpi("Recebido", reais(r.recebido), `das mensalidades de ${competenciaTexto(comp).split(" ")[0].toLowerCase()}`, "destaque")}
          ${kpi("Pendente", reais(r.pendente), "a vencer")}
          ${kpi("Atrasado", reais(r.atrasado), `${r.inadimplentes.length} ${kids ? "criança" : "aluno"}${r.inadimplentes.length === 1 ? "" : "s"}`, r.atrasado ? "ruim" : "")}
        </div>
        <div class="card" style="display:flex;align-items:center;gap:20px">
          <div class="anel">${anelClaroSVG(r.previsto ? r.recebido / r.previsto : 0, "#009b45")}<b>${r.previsto ? Math.round(r.recebido / r.previsto * 100) : 0}%<small>recebido</small></b></div>
          <div><h3 style="font-size:15px">${reais(r.recebido)} de ${reais(r.previsto)}</h3>
          <p class="muted" style="margin:6px 0 0">${emAtraso.length ? `${emAtraso.length} mensalidade${emAtraso.length === 1 ? "" : "s"} em atraso somando todos os meses.` : "Nenhuma mensalidade em atraso."}</p></div>
        </div>
      </div>
      <div class="card">
        <div class="chips seg seg2" id="filtros" style="margin-bottom:10px">${["Todos", "Pago", "Pendente", "Atrasado", "Em atraso (todos os meses)"].map(f => `<button class="chip${estado.filtro === f ? " on" : ""}" data-f="${f}">${f.startsWith("Em atraso") ? '<span class="longo">Em atraso (todos os meses)</span><span class="curto">Todos os atrasos</span>' : f}</button>`).join("")}</div>
        ${visiveis.length ? `<table class="tabela resp mens"><thead><tr><th>${kids ? "Criança · responsável" : "Aluno"}</th><th>Mês</th><th>Vencimento</th><th class="num">Valor</th><th>Status</th><th></th></tr></thead><tbody>${visiveis.map(m => {
          const a = alunos[m.alunoId], s = statusMensalidade(m, hoje);
          const plano = d.planos.find(p => p.id === (m.planoId || a?.plano)), cobre = (Number(m.meses) || 1) > 1 ? ` · cobre ${m.meses} meses` : "";
          const sub = ehTaxaMatricula(m) ? ROTULO_TAXA : a?.categoria === "kids" ? `resp.: ${esc(a.responsavel?.nome || "—")}${cobre}` : `${esc(plano?.nome || a?.plano || "")}${cobre}`;
          return `<tr><td class="m-pessoa cheia">${a ? `<a href="#aluno/${encodeURIComponent(a.id)}">${pessoa(a, sub)}</a>` : "—"}</td><td class="m-mes${estado.filtro.startsWith("Em atraso") ? "" : " esconde-m"}" data-l="Mês:">${competenciaTexto(m.competencia)}</td>
            <td class="m-vence" data-l="Vence:">${dataLonga(m.vencimento)}</td><td class="m-valor num"><b>${reais(m.valor)}</b></td><td class="m-status">${PILL_STATUS[s]}${m.pagoEm ? `<br><small class="muted">${dataLonga(m.pagoEm)} · ${esc(m.forma || "")}</small>` : m.avisoPago ? `<br><small class="aviso-pago" title="O aluno tocou em 'Já paguei' no portal. Confira no extrato e marque como pago.">Aluno avisou que pagou · ${dataLonga(m.avisoPago)}</small>` : ""}</td>
            <td class="m-acao num">${s === "pago" ? "" : `<button class="btn sec peq pagar" data-pagar="${esc(m.id)}">Marcar pago</button>`}</td></tr>`;
        }).join("")}</tbody></table>` : `<div class="vazio">Nenhuma mensalidade com esse filtro.</div>`}
        ${cobertos.length && (estado.filtro === "Todos" || estado.filtro === "Pago") ? `<div class="cobertos"><h4>Já pagos por plano de mais meses <small class="muted">${cobertos.length}</small></h4>
          <div class="lista">${cobertos.map(({ alunoId, mensalidade: m }) => { const a = alunos[alunoId], p = d.planos.find(x => x.id === m.planoId);
            return `<div><a href="#aluno/${encodeURIComponent(alunoId)}" style="color:inherit;text-decoration:none">${pessoa(a, `${esc(p?.nome || "Plano")} de ${competenciaTexto(m.competencia)} · cobre ${m.meses} meses`)}</a><span class="pill ok" style="margin-left:auto">Coberto</span></div>`; }).join("")}</div></div>` : ""}
      </div>`;

    ligarComum();
    ligarAbas(el, ctx);
    el.querySelector("#lancar").onclick = () => abrirLancamento(store, comp, ctx.redesenhar);
    el.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { estado.filtro = b.dataset.f; ctx.redesenhar(); });
    el.querySelectorAll("[data-pagar]").forEach(b => b.onclick = () => {
      const m = d.mensalidades.find(x => x.id === b.dataset.pagar);
      if (m) abrirPagamento(store, m, alunos[m.alunoId], ctx.redesenhar);
    });
  }
};
