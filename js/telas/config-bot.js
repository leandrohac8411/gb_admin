// Configurações › Bot do WhatsApp: estado, números, endereço e chave (só o fim), últimos pedidos.
// A chave aparece inteira só ao gerar; o banco guarda o hash. Desenho: docs/superpowers/specs/2026-12-14-bot-whatsapp-design.md.
import { estadoDoBot, numerosDoBot, montarChave, hashDoSegredo } from "../logica/bot-whatsapp.js";
import { esc, abrirFolha, perguntar, toast, dataLonga, horaTexto } from "../ui/util.js";
import { icone } from "../menu.js";
import { hojeISO } from "../logica/datas.js";

const quando = iso => { const d = new Date(iso); if (isNaN(d)) return "";
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const dia = local === hojeISO() ? "hoje" : dataLonga(local);
  return `${dia}, ${String(d.getHours()).padStart(2, "0")}h${String(d.getMinutes()).padStart(2, "0")}`; };
const TAG = { funcionando: "kids", aguardando: "", parado: "gb1", desligado: "" };

export async function montarBot(caixa, store, nuvem = null) {
  nuvem ||= await import("../nuvem/portal.js"); // os testes passam uma nuvem de mentira
  const endereco = `${location.origin}/api/bot.php`;
  let { config, status } = await nuvem.lerBot();
  const copiar = async (texto, ok) => { try { await navigator.clipboard.writeText(texto); toast(ok); } catch { toast("Não deu para copiar: selecione o texto e copie."); } };

  const desenhar = () => {
    if (!caixa.isConnected) return;
    const e = estadoDoBot(config, status), n = numerosDoBot(store.dados, status, hojeISO()), temChave = !!config?.chaveHash;
    const recentes = (status?.recentes || []).slice(0, 10);
    caixa.innerHTML = `
      <div class="kpis">
        <div class="kpi${e.codigo === "funcionando" ? " destaque" : e.codigo === "parado" ? " ruim" : ""}"><div class="kpi-top"><span>Bot do WhatsApp</span><span class="kpi-ic">${icone("mensagens")}</span></div>
          <b>${esc(e.codigo === "aguardando" ? "Aguardando" : e.texto)}</b><small>${status?.ultimoPedido ? `último pedido ${esc(quando(status.ultimoPedido))}` : e.codigo === "aguardando" ? "chave criada, o bot ainda não chamou" : "gere a chave para ligar"}</small></div>
        <div class="kpi"><div class="kpi-top"><span>Experimentais pelo bot</span><span class="kpi-ic">${icone("prospects")}</span></div><b>${n.agendadas}</b><small>agendadas neste mês</small></div>
        <div class="kpi"><div class="kpi-top"><span>Viraram matrícula</span><span class="kpi-ic">${icone("alunos")}</span></div><b>${n.matriculas}</b><small>de ${n.deBot} que vieram pelo bot</small></div>
        <div class="kpi${n.recusados ? " ruim" : ""}"><div class="kpi-top"><span>Recusados</span><span class="kpi-ic">${icone("alerta")}</span></div><b>${n.recusados}</b><small>${status?.ultimaRecusa ? `${esc(status.ultimaRecusa.motivo)} · ${esc(quando(status.ultimaRecusa.em))}` : "nenhum neste mês"}</small></div>
      </div>
      <div class="cfg-linha">
        <div class="card"><div class="card-cab"><h3>Ligação com o bot</h3><span class="tag ${TAG[e.codigo]} bot-st"><i></i>${esc(e.codigo === "aguardando" ? "Aguardando" : e.texto)}</span></div>
          <p class="muted cfg-nota">Cole o endereço e a chave no sistema do bot. A chave aparece inteira só na hora em que é gerada; gerou outra, a antiga para de funcionar.</p>
          <div class="lista">
            <div><div class="cresce"><b>Endereço</b><div class="bot-campo"><input class="input" readonly value="${esc(endereco)}" aria-label="Endereço para o bot"><button type="button" class="btn sec peq" data-b="copiar">Copiar</button></div></div></div>
            <div><div class="cresce"><b>Chave da academia</b><div class="bot-campo"><input class="input" readonly value="${temChave ? `••••••••••••••••••••  termina em ${esc(config.chaveFim || "")}` : "Nenhuma chave ainda"}" aria-label="Chave da academia"><button type="button" class="btn sec peq" data-b="gerar">${temChave ? "Gerar nova" : "Gerar chave"}</button></div></div></div>
          </div>
          <p class="muted cfg-nota" id="bot-teste" hidden></p>
          <div class="bot-acoes"><button type="button" class="btn" data-b="ajuda">${icone("documentos")}Como configurar o bot</button><button type="button" class="btn sec" data-b="testar">${icone("checkins")}Testar agora</button>
            ${temChave ? `<button type="button" class="btn ghost" data-b="ligar">${config.ativo ? "Desligar" : "Ligar de novo"}</button>` : ""}</div>
        </div>
        <div class="card"><div class="card-cab"><h3>Últimos pedidos do bot</h3><small>${recentes.length ? "10 mais recentes" : ""}</small></div>
          ${recentes.length ? `<div class="lista">${recentes.map(r => `<div><div class="cresce"><b>${esc(r.nome || "Sem nome")}</b><small>${r.situacao === "recusado" ? esc(r.motivo || "Recusado")
            : `${esc(r.turma || "Aula")} · ${esc(dataLonga(r.data || ""))}${r.horario ? ` · ${horaTexto(r.horario)}` : ""}`} · ${esc(quando(r.em))}</small></div>
            <span class="tag ${r.situacao === "recusado" ? "gb1" : "kids"}">${r.situacao === "recusado" ? "Recusado" : "Agendada"}</span></div>`).join("")}</div>`
          : '<div class="vazio">Quando o bot agendar uma aula experimental, ela aparece aqui e cai em Prospects.</div>'}
        </div>
      </div>`;
    const b = k => caixa.querySelector(`[data-b="${k}"]`);
    b("copiar").onclick = () => copiar(endereco, "Endereço copiado");
    b("gerar").onclick = gerar;
    b("ajuda").onclick = ajuda;
    b("testar").onclick = testar;
    if (b("ligar")) b("ligar").onclick = async () => {
      if (config.ativo && !await perguntar("Desligar o bot?", "Ele para de consultar as aulas e de agendar até você ligar de novo.", "Desligar", "Cancelar")) return;
      config = { ...config, ativo: !config.ativo };
      await nuvem.salvarBot(config); toast(config.ativo ? "Bot ligado" : "Bot desligado"); desenhar();
    };
  };

  async function gerar() {
    if (config?.chaveHash && !await perguntar("Gerar uma chave nova?", "A chave atual para de funcionar na hora. Você vai precisar colar a nova no sistema do bot.", "Gerar nova", "Cancelar")) return;
    const { chave, fim } = montarChave(store.academia.id, crypto.getRandomValues(new Uint8Array(24)));
    config = { ativo: true, chaveHash: await hashDoSegredo(chave.split(".")[1]), chaveFim: fim, criadaEm: new Date().toISOString() };
    try { await nuvem.salvarBot(config); } catch { toast("Não deu para salvar a chave. Só o administrador da academia pode gerar."); return; }
    desenhar();
    abrirFolha((f, fechar) => {
      f.innerHTML = `<h3>Chave do bot</h3><p class="muted" style="margin:0">Copie agora e cole no sistema do bot. <b>Ela não aparece de novo</b>: se perder, gere outra.</p>
        <div class="bot-campo"><input class="input" readonly value="${esc(chave)}" aria-label="Chave do bot"><button type="button" class="btn sec peq" id="bot-cp">Copiar</button></div>
        <button class="btn bloco" id="bot-ok">Já copiei</button>`;
      f.querySelector("#bot-cp").onclick = () => copiar(chave, "Chave copiada");
      f.querySelector("#bot-ok").onclick = fechar;
    });
  }

  function ajuda() {
    abrirFolha((f, fechar) => {
      f.innerHTML = `<h3>Como configurar o bot</h3>
        <p class="muted" style="margin:0">No sistema do bot (o fornecedor do WhatsApp), cadastre duas chamadas. Em todas, mande o cabeçalho <b>Authorization: Bearer</b> seguido da chave.</p>
        <div class="lista">
          <div><div class="cresce"><b>1. Ver as aulas experimentais</b><small>GET ${esc(endereco)}?acao=aulas&amp;dias=7 — devolve dia, horário, turma, se é adulto ou kids e o público.</small></div></div>
          <div><div class="cresce"><b>2. Agendar</b><small>POST ${esc(endereco)}?acao=agendar com JSON: nome, telefone, turmaId e data (AAAA-MM-DD) da lista acima; nascimento (AAAA-MM-DD) e obs são opcionais.</small></div></div>
          <div><div class="cresce"><b>3. Resposta</b><small>Deu certo: <b>ok: true</b> e a mensagem pronta para mandar à pessoa. Não deu: <b>ok: false</b> e o motivo (telefone inválido, turma sem aula nesse dia…).</small></div></div>
        </div>
        <p class="muted" style="margin:0">O agendamento cai em Prospects, em Aula experimental, com a origem WhatsApp. Os 14 dias corridos contam da primeira aula feita.</p>
        <button class="btn bloco" id="bot-aj">Entendi</button>`;
      f.querySelector("#bot-aj").onclick = fechar;
    });
  }

  async function testar() {
    const p = caixa.querySelector("#bot-teste");
    p.hidden = false; p.textContent = "Testando…";
    try {
      const r = await fetch(`${endereco}?acao=saude&academia=${encodeURIComponent(store.academia.id)}`, { cache: "no-store" });
      const j = await r.json().catch(() => ({}));
      p.textContent = r.ok && j.ok ? (j.ligado ? "Tudo certo: o servidor respondeu e o bot está ligado." : "O servidor respondeu, mas o bot está desligado: gere a chave ou ligue de novo.")
        : r.status === 503 ? "O servidor respondeu, mas falta instalar a chave do Firebase no Hostinger." : `O servidor não respondeu direito (${r.status}).`;
    } catch { p.textContent = "Não deu para falar com o servidor. Confira se o site está publicado no Hostinger."; }
    status = (await nuvem.lerBot()).status; // aproveita e atualiza os pedidos
  }

  desenhar();
}
