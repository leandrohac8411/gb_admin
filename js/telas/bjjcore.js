// Painel do dono do BJJ Core (só o superadmin): academias, plano, suspender/reativar, academia nova
// com o convite do responsável, entrar numa academia para dar suporte e a migração da GB Sobradinho.
import { esc, abrirFolha, perguntar, toast } from "../ui/util.js";
import { reais } from "../ui/util-admin.js";
import { hojeISO } from "../logica/datas.js";
import { idDaAcademia, mensagemConvite } from "../logica/academia.js";
import { dadosIniciaisAcademia, validarNovaAcademia, linhaDaAcademia, PLANOS_BJJCORE } from "../logica/bjjcore.js";
import { paraDocs } from "../logica/baldes.js";

const opcao = (v, t, atual) => `<option value="${esc(v)}"${String(v) === String(atual) ? " selected" : ""}>${esc(t)}</option>`;
const pillStatus = s => (s === "ativa" ? '<span class="pill ok">Ativa</span>' : '<span class="pill ruim">Suspensa</span>');
const pillLimite = l => (l.situacao.nivel === "cheio" ? '<span class="pill ruim">no limite</span>' : l.situacao.nivel === "aviso" ? '<span class="pill alerta">perto do limite</span>' : "");

function mostrarConvite(academia, email) {
  const msg = mensagemConvite({ email, academia, papel: "dono" });
  abrirFolha((el, fechar) => {
    el.innerHTML = `<h3>Academia criada</h3><p class="muted" style="margin:0">Mande esta mensagem para o responsável (WhatsApp ou e-mail):</p>
      <textarea class="input" rows="6" readonly style="width:100%;resize:none">${esc(msg)}</textarea>
      <div class="acoes"><button class="btn ghost" id="cv-x">Fechar</button><button class="btn" id="cv-copiar">Copiar mensagem</button></div>`;
    el.querySelector("#cv-x").onclick = fechar;
    el.querySelector("#cv-copiar").onclick = async () => {
      try { await navigator.clipboard.writeText(msg); toast("Mensagem copiada"); } catch { toast("Não deu para copiar: selecione o texto e copie."); }
    };
  });
}

// Plano: um dos três do BJJ Core ou personalizado (limite e valor livres).
const camposPlano = (plano = PLANOS_BJJCORE[1]) => {
  const padrao = PLANOS_BJJCORE.findIndex(p => p.limiteAlunos === plano.limiteAlunos && p.valor === plano.valor);
  return `<div class="field cheio"><label for="bc-plano">Plano</label><select class="input" id="bc-plano">${PLANOS_BJJCORE.map((p, i) => opcao(i, `${p.nome} · ${reais(p.valor)}/mês`, padrao)).join("")}${opcao("x", "Personalizado", padrao < 0 ? "x" : "")}</select></div>
    <div class="field"><label for="bc-limite">Limite de alunos ativos</label><input class="input" id="bc-limite" type="number" min="1" step="1" value="${esc(plano.limiteAlunos)}"></div>
    <div class="field"><label for="bc-valor">Valor por mês (R$)</label><input class="input" id="bc-valor" type="number" min="0" step="0.01" value="${esc(plano.valor)}"></div>`;
};
const ligarPlano = el => {
  el.querySelector("#bc-plano").onchange = e => {
    const p = PLANOS_BJJCORE[Number(e.target.value)];
    if (p) { el.querySelector("#bc-limite").value = p.limiteAlunos; el.querySelector("#bc-valor").value = p.valor; }
  };
};
const lerPlano = el => {
  const limiteAlunos = Number(el.querySelector("#bc-limite").value), valor = Math.round(Number(el.querySelector("#bc-valor").value) * 100) / 100;
  const p = PLANOS_BJJCORE.find(x => x.limiteAlunos === limiteAlunos && x.valor === valor);
  return { nome: p?.nome || `Personalizado (${limiteAlunos} alunos)`, limiteAlunos, valor };
};

export async function montarBjjcore(el, { nuvem, gerarDados, sair, entrarSuporte, irParaMinhaAcademia, migracao }) {
  el.innerHTML = `<div class="bjjcore-pagina"><p class="muted">Carregando as academias…</p></div>`;
  let lista = [];
  try {
    const academias = await nuvem.listarAcademias();
    const resumos = await Promise.all(academias.map(a => nuvem.lerResumo(a.id).catch(() => null)));
    lista = academias.map((a, i) => ({ academia: a, linha: linhaDaAcademia(a, resumos[i]) })).sort((x, y) => x.linha.nome.localeCompare(y.linha.nome, "pt-BR"));
  } catch (e) {
    console.error(e);
    el.innerHTML = `<div class="bjjcore-pagina"><div class="card vazio">Não consegui ler as academias. Confira se as regras do Firebase (fase 1) estão publicadas.</div><button class="btn ghost" id="bc-sair">Sair</button></div>`;
    el.querySelector("#bc-sair").onclick = sair;
    return;
  }
  const ativas = lista.filter(x => x.linha.status === "ativa");
  const redesenhar = () => montarBjjcore(el, { nuvem, gerarDados, sair, entrarSuporte, irParaMinhaAcademia, migracao });
  el.innerHTML = `<div class="bjjcore-pagina">
    <header class="bc-topo"><img src="img/bjjcore.png" alt=""><div><h1>BJJ Core</h1><small>Painel do dono</small></div>
      <div class="bc-acoes">${irParaMinhaAcademia ? '<button class="btn sec" id="bc-minha">Minha academia</button>' : ""}<button class="btn" id="bc-nova">Nova academia</button><button class="btn ghost" id="bc-sair">Sair</button></div></header>
    <div class="kpis">
      <div class="kpi"><div class="kpi-top"><span>Academias ativas</span></div><b>${ativas.length}</b><small>${lista.length - ativas.length} suspensa(s)</small></div>
      <div class="kpi"><div class="kpi-top"><span>Alunos ativos</span></div><b>${ativas.reduce((s, x) => s + x.linha.ativos, 0)}</b><small>somando as academias ativas</small></div>
      <div class="kpi destaque"><div class="kpi-top"><span>Receita por mês</span></div><b class="longo">${reais(ativas.reduce((s, x) => s + (Number(x.linha.plano?.valor) || 0), 0))}</b><small>planos das academias ativas</small></div>
    </div>
    <div class="card">${lista.length ? `<table class="tabela resp"><thead><tr><th>Academia</th><th>Plano</th><th>Alunos ativos</th><th>Status</th><th>Entrada</th><th></th></tr></thead><tbody>${lista.map(({ linha: l }) => `<tr>
        <td class="cheia"><b>${esc(l.nome)}</b><br><small class="muted">${esc(l.cidade)} · ${esc(l.id)}</small></td>
        <td>${esc(l.plano?.nome || "—")}<br><small class="muted">${l.plano ? reais(l.plano.valor) + "/mês" : ""}</small></td>
        <td><b>${l.ativos}</b> de ${l.limite || "—"} ${pillLimite(l)}</td>
        <td>${pillStatus(l.status)}</td><td>${esc(l.criadaEm.split("-").reverse().join("/"))}</td>
        <td class="num bc-linha-acoes"><button class="btn sec peq" data-suporte="${esc(l.id)}">Entrar para suporte</button>
          <button class="btn sec peq" data-auditoria="${esc(l.id)}">Auditoria</button>
          <button class="btn sec peq" data-plano="${esc(l.id)}">Plano</button>
          <button class="btn sec peq" data-status="${esc(l.id)}">${l.status === "ativa" ? "Suspender" : "Reativar"}</button></td></tr>`).join("")}</tbody></table>`
      : '<div class="vazio">Nenhuma academia ainda. Comece por "Nova academia" (ou pela migração da GB Sobradinho, abaixo).</div>'}</div>
    <div id="bc-migracao"></div>
  </div>`;
  const $ = s => el.querySelector(s);
  $("#bc-sair").onclick = sair;
  $("#bc-minha")?.addEventListener("click", irParaMinhaAcademia);
  el.querySelectorAll("[data-suporte]").forEach(b => b.onclick = () => entrarSuporte(b.dataset.suporte));
  // Auditoria da academia: entra no suporte direto na tela (só o dono do BJJ Core a vê).
  el.querySelectorAll("[data-auditoria]").forEach(b => b.onclick = () => entrarSuporte(b.dataset.auditoria, "auditoria"));
  el.querySelectorAll("[data-status]").forEach(b => b.onclick = async () => {
    const { academia: a } = lista.find(x => x.academia.id === b.dataset.status);
    const suspender = a.status === "ativa";
    if (!await perguntar(suspender ? `Suspender ${a.nome}?` : `Reativar ${a.nome}?`, suspender
      ? "A equipe e os alunos dessa academia param de conseguir entrar. Nada é apagado: ao reativar, volta tudo como estava."
      : "A equipe e os alunos voltam a entrar normalmente.", suspender ? "Suspender" : "Reativar", "Cancelar")) return;
    try { await nuvem.mudarStatus(a.id, suspender ? "suspensa" : "ativa"); toast(suspender ? "Academia suspensa" : "Academia reativada"); redesenhar(); }
    catch (e) { console.error(e); toast("Não deu para mudar agora. Tente de novo."); }
  });
  el.querySelectorAll("[data-plano]").forEach(b => b.onclick = () => {
    const { academia: a } = lista.find(x => x.academia.id === b.dataset.plano);
    abrirFolha((f, fechar) => {
      f.innerHTML = `<h3>Plano de ${esc(a.nome)}</h3><form class="campos" novalidate>${camposPlano(a.plano || undefined)}
        <p class="aviso cheio" id="bc-erro" hidden></p><div class="acoes cheio"><button type="button" class="btn ghost" id="bc-x">Cancelar</button><button class="btn">Salvar</button></div></form>`;
      ligarPlano(f);
      f.querySelector("#bc-x").onclick = fechar;
      f.querySelector("form").onsubmit = async e => {
        e.preventDefault();
        const plano = lerPlano(f);
        if (!Number.isInteger(plano.limiteAlunos) || plano.limiteAlunos < 1) { f.querySelector("#bc-erro").textContent = "Limite inválido."; f.querySelector("#bc-erro").hidden = false; return; }
        try { await nuvem.mudarPlano(a.id, plano); fechar(); toast("Plano atualizado"); redesenhar(); }
        catch (err) { console.error(err); toast("Não deu para salvar agora."); }
      };
    });
  });
  $("#bc-nova").onclick = () => abrirFolha((f, fechar) => {
    f.innerHTML = `<h3>Nova academia</h3><form class="campos" novalidate>
      <div class="field cheio"><label for="bc-nome">Nome da academia</label><input class="input" id="bc-nome" placeholder="Ex.: Alliance Asa Sul"></div>
      <div class="field cheio"><label for="bc-cidade">Cidade</label><input class="input" id="bc-cidade" placeholder="Ex.: Brasília - DF"></div>
      ${camposPlano()}
      <div class="field cheio"><label for="bc-email">E-mail do responsável (vai receber o convite)</label><input class="input" id="bc-email" type="email" autocomplete="off"></div>
      <p class="aviso cheio" id="bc-erro" hidden></p>
      <div class="acoes cheio"><button type="button" class="btn ghost" id="bc-x">Cancelar</button><button class="btn" id="bc-ok">Criar academia</button></div></form>`;
    ligarPlano(f);
    f.querySelector("#bc-x").onclick = fechar;
    f.querySelector("form").onsubmit = async e => {
      e.preventDefault();
      const nome = f.querySelector("#bc-nome").value.trim(), cidade = f.querySelector("#bc-cidade").value.trim(), emailDono = f.querySelector("#bc-email").value.trim().toLowerCase();
      const plano = lerPlano(f);
      const falha = validarNovaAcademia({ nome, cidade, emailDono, limiteAlunos: plano.limiteAlunos, valor: plano.valor, existentes: lista.map(x => x.academia.id) });
      if (falha) { f.querySelector("#bc-erro").textContent = falha; f.querySelector("#bc-erro").hidden = false; return; }
      f.querySelector("#bc-ok").disabled = true;
      try {
        const id = idDaAcademia(nome);
        await nuvem.criarAcademia(id, { nome, cidade, plano, emailDono }, paraDocs(dadosIniciaisAcademia(() => gerarDados(hojeISO()), { nome, cidade })));
        fechar(); mostrarConvite(nome, emailDono); redesenhar();
      } catch (err) {
        console.error(err); f.querySelector("#bc-ok").disabled = false;
        f.querySelector("#bc-erro").textContent = "Não deu para criar agora. Confira a internet e as regras do Firebase."; f.querySelector("#bc-erro").hidden = false;
      }
    };
  });
  migracao?.($("#bc-migracao"), redesenhar);
}
