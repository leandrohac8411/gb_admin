// Auditoria (só o dono do BJJ Core, dentro de cada academia): quem entrou, o que fez nos portais e quem editou ou excluiu o quê no painel.
// Lê academias/{a}/auditoria (a regra só deixa o dono); as pendências dos professores vêm dos dados do painel.
import { esc, abrirFolha } from "../ui/util.js";
import { cabecalho } from "./comum.js";
import { frase, fraseDoItem, primeiroNome, valorTexto, campoTexto } from "../logica/auditoria.js";
import { resumoPorPessoa, pendenciasDoProfessor, situacaoDoAluno } from "../logica/auditoria-resumo.js";
import { hojeISO } from "../logica/datas.js";
import { semanaDe } from "../logica/avaliacao-professor.js";

const DIA = 864e5;
// Os resumos precisam dos 30 dias inteiros: lê página por página até o teto (protege as leituras grátis do dia).
const TETO = 3000, RECARREGAR = 5 * 60e3;
const ABAS = [["movimento", "Movimento"], ["equipe", "Equipe e professores", "Equipe"], ["alunos", "Alunos"]];
const TIPOS = [["tudo", "Tudo"], ["entradas", "Entradas"], ["edicoes", "Edições"], ["exclusoes", "Exclusões"], ["portais", "Portais"]];
const PERIODOS = [["1", "Hoje"], ["7", "7 dias"], ["30", "30 dias"]];
const APP = { painel: "Painel", professor: "Professor", aluno: "Aluno" };

const estado = { aba: "movimento", filtro: { tipo: "tudo", periodo: "7", pessoa: "" }, busca: "",
  eventos: null, ultimo: null, fim: false, carregando: false, lidoEm: 0, erro: "", acessos: null, feitas: null, limpou: false };

const temItem = (ev, tipo) => (ev.itens || []).some(i => i.tipo === tipo);
const passa = {
  tudo: () => true,
  entradas: ev => ev.tipo === "entrou",
  edicoes: ev => ev.tipo === "editou" && (temItem(ev, "editou") || temItem(ev, "criou")),
  exclusoes: ev => ev.tipo === "editou" && temItem(ev, "excluiu"),
  portais: ev => ev.app !== "painel"
};
const quemE = ev => `${ev.app}:${ev.pessoaId || ev.uid}`;

// Linhas da aba Movimento, já filtradas, em frases de gente (exclusões em lote mostram só os itens excluídos).
export function linhasDoMovimento(eventos, filtro, agoraMs = Date.now()) {
  const inicioHoje = new Date(agoraMs); inicioHoje.setHours(0, 0, 0, 0);
  const desde = filtro.periodo === "1" ? inicioHoje.getTime() : agoraMs - Number(filtro.periodo || 30) * DIA;
  return (eventos || []).filter(ev => (ev.em || 0) >= desde && (passa[filtro.tipo] || passa.tudo)(ev) && (!filtro.pessoa || quemE(ev) === filtro.pessoa))
    .sort((a, b) => (b.em || 0) - (a.em || 0))
    .map(ev => {
      const itens = filtro.tipo === "exclusoes" ? (ev.itens || []).filter(i => i.tipo === "excluiu") : ev.itens;
      const texto = itens?.length === 1 ? `${primeiroNome(ev.nome)} ${fraseDoItem(itens[0])}` : frase({ ...ev, itens });
      return { ev, texto, detalhe: (itens || []).some(i => i.mudancas?.length || i.copia) ? itens : null };
    });
}

const hora = ms => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, "0")}h${String(d.getMinutes()).padStart(2, "0")}`; };
const diaTexto = (ms, agora) => {
  const d = new Date(ms), h = new Date(agora); d.setHours(0, 0, 0, 0); h.setHours(0, 0, 0, 0);
  const n = Math.round((h - d) / DIA);
  if (n === 0) return "Hoje";
  if (n === 1) return "Ontem";
  return d.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" }).replace(/^./, c => c.toUpperCase());
};
export const haQuanto = (ms, agora = Date.now()) => {
  if (!ms) return "nunca";
  const n = Math.floor((agora - ms) / DIA);
  if (n <= 0) return `hoje às ${hora(ms)}`;
  if (n === 1) return "ontem";
  return `há ${n} dias`;
};

// Rótulo curto (3º item) aparece no celular, no lugar do longo.
const segmento = (lista, atual, attr, extra = "") => `<div class="chips seg${extra}">${lista.map(([v, t, curto]) =>
  `<button type="button" class="chip${v === atual ? " on" : ""}" data-${attr}="${v}">${curto ? `<span class="longo">${esc(t)}</span><span class="curto">${esc(curto)}</span>` : esc(t)}</button>`).join("")}</div>`;

function folhaDetalhe(texto, itens) {
  abrirFolha((el, fechar) => {
    el.innerHTML = `<h3>${esc(texto)}</h3>${itens.map(i => `<div class="aud-det">
      ${itens.length > 1 ? `<b>${esc(fraseDoItem({ ...i, mudancas: null }).replace(/^./, c => c.toUpperCase()))}</b>` : ""}
      ${i.mudancas?.length ? `<ul>${i.mudancas.map(m => `<li><span>${esc(campoTexto(m.campo))}</span><s>${esc(valorTexto(m.antes))}</s><em>${esc(valorTexto(m.depois))}</em></li>`).join("")}</ul>` : ""}
      ${i.copia ? `<p class="muted">Como estava antes de excluir:</p><ul>${Object.entries(i.copia).filter(([k]) => k !== "_o").map(([k, v]) => `<li><span>${esc(campoTexto(k))}</span><em>${esc(valorTexto(v))}</em></li>`).join("")}</ul>` : ""}
    </div>`).join("")}<div class="acoes"><button class="btn" id="aud-ok">Fechar</button></div>`;
    el.querySelector("#aud-ok").onclick = fechar;
  });
}

function movimento(d, agora) {
  const linhas = linhasDoMovimento(estado.eventos, estado.filtro, agora);
  const pessoas = resumoPorPessoa(estado.eventos, agora).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  let ultimoDia = "";
  const lista = linhas.map((l, i) => {
    const dia = diaTexto(l.ev.em, agora), cab = dia !== ultimoDia ? `<h4 class="aud-dia">${esc(dia)}</h4>` : "";
    ultimoDia = dia;
    const tag = l.detalhe ? "button" : "div";
    return `${cab}<${tag} class="aud-linha${l.detalhe ? " clica" : ""}"${l.detalhe ? ` data-aud-i="${i}" type="button"` : ""}>
      <span class="aud-hora">${hora(l.ev.em)}</span><span class="aud-txt">${esc(l.texto)}</span>
      <span class="pill neutro">${APP[l.ev.app] || ""}</span>${l.detalhe ? '<span class="aud-seta">›</span>' : ""}</${tag}>`;
  }).join("");
  return {
    html: `<div class="filtros aud-filtros">
        <select class="input" id="aud-pessoa"><option value="">Todas as pessoas</option>${pessoas.map(p => `<option value="${esc(p.chave)}"${p.chave === estado.filtro.pessoa ? " selected" : ""}>${esc(p.nome)} · ${APP[p.app]}</option>`).join("")}</select>
        ${segmento(TIPOS, estado.filtro.tipo, "aud-tipo")}${segmento(PERIODOS, estado.filtro.periodo, "aud-per")}</div>
      <section class="card aud-lista">${lista || '<p class="muted">Nada registrado nesse período.</p>'}
        ${estado.fim ? "" : `<button class="btn ghost" id="aud-mais"${estado.carregando ? " disabled" : ""}>Carregar mais</button>`}</section>`,
    ligar: el => el.querySelectorAll("[data-aud-i]").forEach(b => b.onclick = () => { const l = linhas[Number(b.dataset.audI)]; folhaDetalhe(l.texto, l.detalhe); })
  };
}

function cartaoPessoa(r, agora, extra = "") {
  const parado = !r || agora - r.ultimo > 7 * DIA;
  return `<div class="aud-ult${parado ? " parado" : ""}"><small>Último acesso</small><b>${r ? esc(haQuanto(r.ultimo, agora)) : "sem registro"}</b></div>
    <div class="aud-nums"><span><b>${r?.entradas30 || 0}</b> entradas</span><span><b>${r?.acoes30 || 0}</b> ações</span><small>nos últimos 30 dias</small></div>
    ${r?.ultimaAcao ? `<p class="aud-ultima">${esc(frase(r.ultimaAcao))} · ${esc(haQuanto(r.ultimaAcao.em, agora))}</p>` : ""}${extra}`;
}

function equipe(d, agora) {
  const resumo = resumoPorPessoa(estado.eventos, agora), hoje = hojeISO();
  const profs = (d.professores || []).filter(p => p.ativo !== false).map(p => {
    const r = resumo.find(x => x.app === "professor" && x.pessoaId === p.id);
    const pend = pendenciasDoProfessor(d, p, hoje, estado.feitas || [], estado.eventos);
    const linha = (n, t) => `<li class="${n ? "tem" : ""}"><span>${t}</span><b>${n}</b></li>`;
    const extra = `<ul class="aud-pend">${linha(pend.presenca, "Presença não lançada (7 dias)")}${linha(pend.avaliar, "Avaliações da semana por fazer")}
      <li><span>Fotos postadas (30 dias)</span><b>${pend.fotos30} de ${pend.aulas30}</b></li></ul>`;
    return { nome: p.nome, sub: "Professor", ultimo: r?.ultimo || 0, html: cartaoPessoa(r, agora, extra) };
  });
  const daEquipe = resumo.filter(r => r.app === "painel").map(r => ({ nome: r.nome, sub: r.perfil || "Equipe", ultimo: r.ultimo, html: cartaoPessoa(r, agora) }));
  const todos = [...profs, ...daEquipe].sort((a, b) => a.ultimo - b.ultimo);
  return { html: `<p class="muted aud-nota">Quem está há mais tempo sem aparecer vem primeiro. As pendências são as mesmas que o professor vê no portal dele.</p>
    <div class="aud-pessoas">${todos.map(p => `<section class="card aud-pessoa"><header><b>${esc(p.nome)}</b><small>${esc(p.sub)}</small></header>${p.html}</section>`).join("") || '<p class="muted">Ninguém registrado ainda.</p>'}</div>` };
}

function alunos(d, agora) {
  const temConta = id => !!estado.acessos?.some(a => a.alunoId === id || Object.keys(a.perfis || {}).includes(id));
  const ativos = (d.alunos || []).filter(a => a.status === "ativo");
  const inicio = estado.eventos.length ? Math.min(...estado.eventos.map(e => e.em || agora)) : agora;
  const linhas = ativos.map(a => ({ a, s: situacaoDoAluno(a, temConta(a.id), estado.eventos, inicio) }));
  const conta = t => linhas.filter(l => l.s.tipo === t).length, diario = linhas.filter(l => l.s.diario).length;
  const b = estado.busca.trim().toLowerCase();
  const ordem = { "sem-entrada": 0, "sem-conta": 1, entrou: 2 };
  const vis = linhas.filter(l => !b || l.a.nome.toLowerCase().includes(b))
    .sort((x, y) => ordem[x.s.tipo] - ordem[y.s.tipo] || (x.s.ultimo || 0) - (y.s.ultimo || 0) || x.a.nome.localeCompare(y.a.nome, "pt-BR"));
  const texto = s => s.tipo === "entrou" ? `entrou ${haQuanto(s.ultimo, agora)}${s.diario ? " · usa o Diário" : ""}` : s.texto;
  return { html: `<div class="aud-tiles">
      <div><b>${conta("entrou")}</b><small>entraram no portal</small></div><div><b>${diario}</b><small>usam o Diário de Tatame</small></div>
      <div><b>${conta("sem-entrada")}</b><small>têm conta e não entraram</small></div><div><b>${conta("sem-conta")}</b><small>ainda sem conta</small></div></div>
    <section class="card aud-lista"><input class="input" id="aud-busca" placeholder="Buscar aluno" value="${esc(estado.busca)}">
      ${vis.map(l => `<div class="aud-linha"><span class="aud-txt"><b>${esc(l.a.nome)}</b></span><span class="aud-sit ${l.s.tipo}">${esc(texto(l.s))}</span></div>`).join("")}</section>` };
}

async function carregar(ctx, mais = false) {
  const api = ctx.auditoria || await import("../nuvem/auditoria.js");
  estado.carregando = true;
  try {
    let r = await api.lerAuditoria({ desdeMs: Date.now() - 30 * DIA, depoisDe: mais ? estado.ultimo : null });
    estado.eventos = mais ? [...estado.eventos, ...r.eventos] : r.eventos;
    while (!r.fim && estado.eventos.length < TETO) {
      r = await api.lerAuditoria({ desdeMs: Date.now() - 30 * DIA, depoisDe: r.ultimo });
      estado.eventos.push(...r.eventos);
    }
    estado.ultimo = r.ultimo; estado.fim = r.fim; estado.erro = ""; estado.lidoEm = Date.now();
  } catch (e) { console.error(e); estado.eventos ||= []; estado.fim = true; estado.erro = "Não consegui ler a auditoria. Se acabou de atualizar o sistema, as regras do Firebase precisam ser publicadas."; }
  estado.carregando = false;
  if (!estado.limpou) { estado.limpou = true; api.apagarAntigos?.().catch(e => console.error(e)); }
  ctx.redesenhar();
}

async function carregarExtras(ctx) {
  if (ctx.auditoria) { estado.acessos = []; estado.feitas = []; return; }
  const [{ lerAcessos }, { db }, fs, { caminho }] = await Promise.all([import("../nuvem/portal.js"), import("../nuvem/firebase.js"),
    import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js"), import("../logica/academia.js")]);
  const [acessos, feitas] = await Promise.all([lerAcessos().catch(() => []),
    fs.getDocs(fs.query(fs.collection(db, ...caminho("avaliacoesProfessor")), fs.where("periodo", "==", semanaDe(hojeISO()))))
      .then(s => s.docs.map(x => x.data())).catch(() => [])]);
  estado.acessos = acessos; estado.feitas = feitas;
  ctx.redesenhar();
}

export default {
  titulo: "Auditoria",
  montar(el, _params, ctx) {
    const { store } = ctx, d = store.dados, agora = Date.now();
    const dono = store.superadmin || store.modo === "demo" || !!ctx.auditoria;
    if (!dono) { el.innerHTML = `${cabecalho("Auditoria")}<section class="card"><p class="muted" style="margin:0">Só o dono do BJJ Core vê a auditoria.</p></section>`; return; }
    // Fora do banco (demonstração) não há o que ler.
    if (estado.eventos === null && !ctx.auditoria && store.modo !== "painel") { estado.eventos = []; estado.fim = true; }
    // Voltou para a tela depois de um tempo: lê de novo (o que aconteceu enquanto isso aparece).
    if (estado.eventos !== null && !estado.carregando && Date.now() - estado.lidoEm > RECARREGAR && (ctx.auditoria || store.modo === "painel")) estado.eventos = null;
    if (estado.eventos === null && !estado.carregando) { carregar(ctx); }
    if (estado.acessos === null) { estado.acessos = []; if (ctx.auditoria || store.modo === "painel") carregarExtras(ctx).catch(e => console.error(e)); }
    const corpo = estado.eventos === null ? { html: '<section class="card"><p class="muted">Carregando…</p></section>' }
      : estado.aba === "equipe" ? equipe(d, agora) : estado.aba === "alunos" ? alunos(d, agora) : movimento(d, agora);
    el.innerHTML = `${cabecalho("Auditoria", "Quem entrou e quem mexeu no quê, nos últimos 30 dias. Só você vê esta tela.", `<button class="btn ghost" id="aud-atualizar"${estado.carregando ? " disabled" : ""}>Atualizar</button>`)}
      ${segmento(ABAS, estado.aba, "aud-aba", " aud-abas")}
      ${estado.erro ? `<p class="aviso">${esc(estado.erro)}</p>` : ""}${corpo.html}`;
    corpo.ligar?.(el);
    el.querySelectorAll("[data-aud-aba]").forEach(b => b.onclick = () => { estado.aba = b.dataset.audAba; ctx.redesenhar(); });
    el.querySelectorAll("[data-aud-tipo]").forEach(b => b.onclick = () => { estado.filtro.tipo = b.dataset.audTipo; ctx.redesenhar(); });
    el.querySelectorAll("[data-aud-per]").forEach(b => b.onclick = () => { estado.filtro.periodo = b.dataset.audPer; ctx.redesenhar(); });
    el.querySelector("#aud-pessoa")?.addEventListener("change", e => { estado.filtro.pessoa = e.target.value; ctx.redesenhar(); });
    el.querySelector("#aud-mais")?.addEventListener("click", () => carregar(ctx, true));
    el.querySelector("#aud-atualizar")?.addEventListener("click", () => { if (estado.carregando) return; estado.eventos = null; ctx.redesenhar(); });
    const busca = el.querySelector("#aud-busca");
    busca?.addEventListener("input", e => { estado.busca = e.target.value; ctx.redesenhar(); const n = document.getElementById("aud-busca"); n?.focus(); n?.setSelectionRange(estado.busca.length, estado.busca.length); });
  }
};
