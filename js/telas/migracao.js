// Migração da GB Sobradinho (no painel do dono do BJJ Core): copia os dados da raiz do banco para
// academias/gb-sobradinho, mostra a conferência e só então libera apagar os dados antigos.
// Some sozinha quando não há mais nada na raiz. Os diários dos alunos não são tocados (cada aluno leva o dele).
import { esc, perguntar, toast } from "../ui/util.js";
import { reais } from "../ui/util-admin.js";
import { migrarDocsPainel, contarItens, acessoComAcademia, tetoDeAlunos, separarValidos, carimbarParaCopia, faltantesNoPainel, presencaNoPainel } from "../logica/migracao.js";
import { PLANOS_BJJCORE } from "../logica/bjjcore.js";
import { emAcademia } from "../logica/academia.js";

export const ID_GB = "gb-sobradinho";
const COLECOES = ["rostos", "fotos", "portal", "portalGrade", "portalAulas", "checkinsAluno", "inscricoesAluno"];

const logoComoDataUrl = async () => {
  try {
    const b = await (await fetch("img/logo-sobradinho-mini.png")).blob();
    return await new Promise((ok, erro) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = erro; r.readAsDataURL(b); });
  } catch { return null; }
};

export async function montarMigracao(el, { nuvem, usuario, redesenhar }) {
  let antigo;
  try { antigo = await nuvem.lerColecaoAntiga("painel"); } catch (e) { console.error(e); el.innerHTML = ""; return; }
  if (!Object.keys(antigo).length) { el.innerHTML = ""; return; } // nada na raiz: já migrou e apagou
  const cfg = antigo.config?.valor?.academia || {};
  const contagem = contarItens(antigo);
  const passo = t => { el.querySelector("#mg-passo").textContent = t; };

  el.innerHTML = `<div class="card"><div class="card-cab"><div><h3>Migração da GB Sobradinho</h3>
      <small>Os dados de hoje estão na raiz do banco. Copie para a academia <b>${ID_GB}</b>, confira e só depois apague os antigos.</small></div></div>
    <p class="muted" style="margin:0">No banco antigo: ${Object.entries(contagem).map(([c, n]) => `${esc(c)} ${n}`).join(" · ")}</p>
    <div class="campos" style="margin-top:10px"><div class="field"><label for="mg-plano">Plano da GB Sobradinho</label>
      <select class="input" id="mg-plano">${PLANOS_BJJCORE.map((p, i) => `<option value="${i}"${i === 2 ? " selected" : ""}>${esc(p.nome)} · ${reais(p.valor)}/mês</option>`).join("")}</select></div></div>
    <div class="acoes" style="justify-content:flex-start;margin-top:10px"><button class="btn" id="mg-copiar">Copiar dados antigos para ${ID_GB}</button>
      <button class="btn sec" id="mg-conferir">Só conferir</button></div>
    <p class="muted" id="mg-passo" style="margin:8px 0 0"></p>
    <div id="mg-tabela"></div>
    <div class="acoes" style="justify-content:flex-start"><button class="btn" id="mg-apagar" hidden>Apagar dados antigos</button></div></div>`;
  const $ = s => el.querySelector(s);

  // Conferência: painel item a item por coleção; nas outras coleções, cada documento copiado tem que estar lá.
  const conferirTudo = async () => {
    passo("Conferindo…");
    const linhas = [];
    const novo = await nuvem.lerColecaoDaAcademia(ID_GB, "painel");
    // Cada item antigo tem que estar lá; os itens novos (a academia já em uso) não contam como diferença.
    const c = presencaNoPainel(antigo, novo), antes = contarItens(antigo), depois = contarItens(novo);
    for (const k of Object.keys(antes)) linhas.push({ nome: `painel › ${k}`, antes: antes[k], depois: depois[k] || 0, ok: !c.diferencas.some(d => d.startsWith(k + ":")), nota: "" });
    for (const col of COLECOES) {
      const { validos, ignorados } = separarValidos(col, await nuvem.lerColecaoAntiga(col), antigo);
      const copiados = await nuvem.lerColecaoDaAcademia(ID_GB, col);
      const faltam = Object.keys(validos).filter(id => !Object.hasOwn(copiados, id));
      linhas.push({ nome: col, antes: Object.keys(validos).length, depois: Object.keys(validos).length - faltam.length, ok: !faltam.length,
        nota: ignorados.length ? `${ignorados.length} ignorado(s): de aluno/turma que não existe mais` : "" });
    }
    const acessos = Object.values(await nuvem.lerColecaoAntiga("acessos"));
    const semAcademia = acessos.filter(a => !a.academiaId).length;
    linhas.push({ nome: "acessos com academiaId", antes: acessos.length, depois: acessos.length - semAcademia, ok: !semAcademia, nota: "" });
    const membro = await nuvem.lerMembro(usuario.uid);
    linhas.push({ nome: "você como dono", antes: 1, depois: membro?.academiaId === ID_GB && membro?.papel === "dono" ? 1 : 0, ok: membro?.academiaId === ID_GB && membro?.papel === "dono", nota: "" });
    const tudoOk = c.ok && linhas.every(l => l.ok);
    $("#mg-tabela").innerHTML = `<table class="tabela" style="margin-top:10px"><thead><tr><th>O quê</th><th class="num">Antes</th><th class="num">Na academia</th><th></th></tr></thead><tbody>
      ${linhas.map(l => `<tr><td>${esc(l.nome)}${l.nota ? `<br><small class="muted">${esc(l.nota)}</small>` : ""}</td><td class="num">${l.antes}</td><td class="num">${l.depois}</td>
        <td>${l.ok ? '<span class="pill ok">ok</span>' : '<span class="pill ruim">diferente</span>'}</td></tr>`).join("")}</tbody></table>`;
    $("#mg-apagar").hidden = !tudoOk;
    passo(tudoOk ? "Tudo conferido. Abra a academia (Entrar para suporte ou Minha academia) e confira as telas antes de apagar os dados antigos."
      : "Há diferenças. Rode \"Copiar\" de novo (só acrescenta o que falta, nunca sobrescreve) e confira outra vez.");
    return tudoOk;
  };

  $("#mg-conferir").onclick = () => conferirTudo().catch(e => { console.error(e); passo("Não deu para conferir agora."); });

  $("#mg-copiar").onclick = async () => {
    const plano = PLANOS_BJJCORE[Number($("#mg-plano").value)];
    if ((contagem.alunos || 0) > tetoDeAlunos(plano.limiteAlunos)) {
      return passo(`São ${contagem.alunos} alunos no cadastro (ativos e inativos); o plano escolhido aceita até ${tetoDeAlunos(plano.limiteAlunos)}. Escolha um plano maior.`);
    }
    if (!await perguntar("Copiar os dados da GB Sobradinho?", `Os dados de hoje são copiados para a academia ${ID_GB}. Nada é apagado agora. Pode rodar de novo sem duplicar.`, "Copiar", "Cancelar")) return;
    $("#mg-copiar").disabled = true;
    try {
      passo("Criando a academia…");
      await nuvem.garantirAcademia(ID_GB, { nome: cfg.nome || "GB Sobradinho", cidade: cfg.cidade || "Sobradinho - DF", plano, contato: { email: usuario.email } });
      passo("Copiando o painel…");
      // Só o que falta, com merge: rodar de novo com a academia já em uso nunca sobrescreve nada.
      const novos = migrarDocsPainel(antigo, { agora: new Date().toISOString(), logoPadrao: await logoComoDataUrl() });
      await nuvem.gravarEmLote(emAcademia(ID_GB, "painel"), faltantesNoPainel(novos, await nuvem.lerColecaoDaAcademia(ID_GB, "painel")), 5, { merge: true });
      passo("Você como dono da academia…");
      await nuvem.gravarMembro(usuario.uid, { academiaId: ID_GB, papel: "dono", email: usuario.email.toLowerCase(), nome: usuario.displayName || usuario.email.split("@")[0] });
      for (const col of COLECOES) {
        passo(`Copiando ${col}…`);
        const { validos } = separarValidos(col, await nuvem.lerColecaoAntiga(col), antigo);
        const ja = await nuvem.lerColecaoDaAcademia(ID_GB, col);
        const falta = Object.fromEntries(Object.entries(validos).filter(([id]) => !Object.hasOwn(ja, id)).map(([id, d]) => [id, carimbarParaCopia(col, d, nuvem.agoraServidor())]));
        await nuvem.gravarEmLote(emAcademia(ID_GB, col), falta, col === "fotos" ? 5 : 10);
      }
      passo("Ligando os acessos dos alunos à academia…");
      const acessos = await nuvem.lerColecaoAntiga("acessos");
      await nuvem.gravarEmLote(["acessos"], Object.fromEntries(Object.entries(acessos).filter(([, a]) => !a.academiaId).map(([email, a]) => [email, acessoComAcademia(a, ID_GB)])));
      toast("Dados copiados");
      await conferirTudo();
    } catch (e) {
      console.error(e);
      passo(`Parou no meio (${e?.code || e?.message || "erro"}). Rode "Copiar" de novo: o que já foi copiado não duplica.`);
    } finally { $("#mg-copiar").disabled = false; }
  };

  $("#mg-apagar").onclick = async () => {
    if (!await perguntar("Apagar os dados antigos?", "Sai da raiz do banco: painel, rostos, fotos, portal e pedidos dos alunos. A cópia na academia fica. Os diários dos alunos não são apagados.", "Continuar", "Cancelar")) return;
    if (!await perguntar("Tem certeza?", "Não tem como desfazer. Só confirme se você já abriu a academia e conferiu alunos, mensalidades e check-ins.", "Apagar de vez", "Cancelar")) return;
    $("#mg-apagar").disabled = true;
    try {
      if (!await conferirTudo()) return;
      for (const col of [...COLECOES, "painel"]) { passo(`Apagando ${col} antigo…`); await nuvem.apagarColecaoAntiga(col); }
      toast("Dados antigos apagados");
      redesenhar();
    } catch (e) {
      console.error(e); passo("Não deu para apagar tudo agora. Tente de novo.");
    } finally { $("#mg-apagar").disabled = false; }
  };
}
