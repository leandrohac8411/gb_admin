// GB Admin: roteador por hash (#rota/param) e moldura com menu lateral.
import { desenharMenu, itemDoMenu, alternarGrupo, icone } from "./menu.js";
import { resumoDashboard } from "./logica/indicadores.js";
import { hojeISO } from "./logica/datas.js";
import { esc, fecharFolhas, limitarCampos } from "./ui/util.js";
import { usuarioDaSaudacao } from "./logica/usuarios.js";
import { urlDaLogo, lembrarAcademia } from "./ui/logo.js";
import { definirAcademiaDoCabecalho } from "./telas/comum.js";
import embreve from "./telas/embreve.js";
import { lerRota } from "./rota.js";
import { rotaDaTela } from "./logica/equipe.js";
import { pendenciasEquipe } from "./logica/escala.js";
import { bloqueadosPorAtraso } from "./logica/portal-financeiro.js";

const TELAS = {};
const ctx = { store: null, ir: rota => { location.hash = "#" + rota; }, redesenhar: () => desenhar() };

const lateral = document.getElementById("lateral");
const fundoMenu = document.getElementById("fundo-menu");
const tela = document.getElementById("tela");
const heroTitulo = document.getElementById("hero-titulo"), heroSub = document.getElementById("hero-sub"), ola = document.getElementById("ola");
const sino = document.getElementById("sino"), avisos = document.getElementById("avisos");
// Frase do topo: o nome da academia de quem entrou (BJJ Core multiacademia).
const lema = () => `${ctx.store?.dados?.config?.academia?.nome || "BJJ Core"} – Gestão completa da sua academia`;

function abrirMenu(abrir) {
  document.body.classList.toggle("menu-aberto", abrir);
  fundoMenu.hidden = !abrir;
}
document.getElementById("abrir-menu").onclick = () => abrirMenu(true);
fundoMenu.onclick = () => abrirMenu(false);

// Busca do topo: leva para Alunos já filtrado.
document.getElementById("busca-topo").onsubmit = e => {
  e.preventDefault();
  const q = document.getElementById("busca-topo-q").value.trim();
  ctx.ir(q ? `alunos/busca/${encodeURIComponent(q)}` : "alunos");
};

// Sino: pendências do dia, as mesmas do Dashboard.
function pendencias() {
  if (!ctx.store) return [];
  const r = resumoDashboard(ctx.store.dados, hojeISO()), l = [];
  if (r.aptos) l.push(["graduacoes", "graduacoes", `${r.aptos} aptos a graduar`]);
  if (r.viramAdultos) l.push(["graduacoes", "alunos", `${r.viramAdultos} criança(s) fez 16 anos`]);
  if (r.inadimplentes) l.push(["financeiro", "financeiro", `${r.inadimplentes} mensalidade(s) atrasada(s)`]);
  const avisaram = (ctx.store.dados.mensalidades || []).filter(m => m.avisoPago && !m.pagoEm).length;
  if (avisaram) l.push(["financeiro", "financeiro", `${avisaram} aluno(s) avisou(aram) que pagou: confira no extrato`]);
  // Portal do professor: aula sem professor até amanhã, trocas recentes e convidados que viraram prospect.
  const eq = pendenciasEquipe(ctx.store.dados, hojeISO());
  if (eq.semProfessor) l.push(["escala", "agenda", `${eq.semProfessor} aula(s) sem professor até amanhã`]);
  if (eq.trocasRecentes) l.push(["escala", "agenda", `${eq.trocasRecentes} troca(s) de professor nos últimos 2 dias`]);
  const convidados = (ctx.store.dados.prospects || []).filter(p => p.origem === "Convidado" && p.etapa === "experimental").length;
  if (convidados) l.push(["prospects", "prospects", `${convidados} convidado(s) com 3 aulas: hora de fechar a matrícula`]);
  // Regra: 3 semanas de atraso tiram o portal; fica aqui até pagar, dizendo quem e por quê.
  const semPortal = bloqueadosPorAtraso(ctx.store.dados, hojeISO());
  if (semPortal.length) l.push(["financeiro", "financeiro", semPortal.length === 1
    ? `${esc(semPortal[0].nome.split(" ")[0])} sem portal: mensalidade com mais de 3 semanas de atraso (${semPortal[0].dias} dias)`
    : `${semPortal.length} alunos sem portal: mensalidade com mais de 3 semanas de atraso`]);
  const fora = ctx.store.portal?.excedentes?.() || [];
  if (fora.length) l.push(["alunos", "alunos", `${fora.length} aluno(s) fora do portal: mais de 8 no mesmo e-mail`]);
  const hoje = hojeISO().slice(5);
  const niver = r.aniversariantes.filter(a => a.nascimento.slice(5) === hoje).length;
  if (niver) l.push(["dashboard", "presente", `${niver} aniversariante(s) hoje 🎉`]);
  return l;
}
function fecharAvisos() { avisos.hidden = true; sino.setAttribute("aria-expanded", "false"); }
sino.onclick = e => {
  e.stopPropagation();
  if (!avisos.hidden) return fecharAvisos();
  const l = pendencias();
  avisos.innerHTML = `<b>Avisos</b>` + (l.length ? l.map(([rota, ic, t]) => `<a href="#${rota}">${icone(ic)}<span>${t}</span></a>`).join("") : `<p>Tudo em dia!</p>`);
  avisos.hidden = false; sino.setAttribute("aria-expanded", "true");
};
document.addEventListener("click", e => { if (!avisos.hidden && !avisos.contains(e.target)) fecharAvisos(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") fecharAvisos(); });

// O título da tela sobe para o cabeçalho com o kimono; na página fica só a barra de ações.
function subirTitulo(titulo) {
  const cab = tela.querySelector(".cab");
  const bloco = cab?.firstElementChild?.querySelector("h1") ? cab.firstElementChild : null;
  heroTitulo.textContent = bloco?.querySelector("h1").textContent || titulo;
  const sub = bloco?.querySelector("p");
  heroSub.innerHTML = sub ? sub.innerHTML : esc(lema());
  if (bloco) { bloco.remove(); if (!cab.children.length) cab.remove(); }
}

export function registrar(rota, modulo) { TELAS[rota] = modulo; }
export function definirStore(store) { ctx.store = store; }
export const lerStore = () => ctx.store;

// Telas que quem entrou pode ver (equipe: pelo perfil; dono: todas). Devolve { permitidas: Set|null, papel }.
let permissoes = null;
export function definirPermissoes(fn) { permissoes = fn; }
const semAcesso = {
  titulo: "Sem acesso",
  montar(el) { el.innerHTML = `<div class="card vazio"><b>Seu perfil não tem acesso a esta tela.</b><p class="muted">Fale com o responsável da academia. <a class="link" href="#dashboard">Ir para o Dashboard</a></p></div>`; }
};

const naoEncontrada = {
  titulo: "Não encontrado",
  montar(el) {
    el.innerHTML = `<div class="vazio grande"><h2>Página não encontrada</h2><p>Esse endereço não existe no painel.</p><a class="btn" href="#dashboard">Ir para o Dashboard</a></div>`;
  }
};

export function desenhar() {
  const { rota, params } = lerRota(location.hash);
  const doMenu = itemDoMenu(rota);
  const perm = permissoes?.() || { permitidas: null, papel: "Administrador" };
  const bloqueada = perm.permitidas && itemDoMenu(rotaDaTela(rota)) && !perm.permitidas.has(rotaDaTela(rota));
  const tela_ = bloqueada ? semAcesso : (Object.hasOwn(TELAS, rota) && TELAS[rota]) || (doMenu ? embreve : naoEncontrada);
  const ativa = rota === "aluno" ? "alunos" : rota === "evento" ? "eventos" : rota;
  const d = ctx.store?.dados, cfg = d?.config;
  // Quem entrou (Permissões › Usuários, pelo e-mail do login) dá o nome e o Bem-vindo/Bem-vinda.
  const u = usuarioDaSaudacao(d?.usuarios, emailLogado, cfg?.usuario);
  const logo = urlDaLogo(cfg);
  definirAcademiaDoCabecalho(cfg?.academia?.nome);
  if (cfg) lembrarAcademia(cfg);
  lateral.innerHTML = desenharMenu(ativa, u, { adminBjjcore: !!aoAdminBjjcore, sair: !!aoSair, restaurar: !mostrarRestaurar || mostrarRestaurar() ? rotuloRestaurar : "", logo, academia: cfg?.academia?.nome || "BJJ Core", permitidas: perm.permitidas, papel: perm.papel });
  const mini = document.querySelector(".logo-mini img");
  if (mini && mini.getAttribute("src") !== logo) mini.src = logo;
  lateral.querySelectorAll("[data-grupo]").forEach(b => b.onclick = () => {
    alternarGrupo(b.dataset.grupo);
    const g = b.parentElement, aberto = g.classList.toggle("aberto");
    b.setAttribute("aria-expanded", String(aberto));
  });
  ola.innerHTML = `${u.sexo === "F" ? "Bem-vinda" : "Bem-vindo"}, <b>${esc(String(u.nome || "").trim().split(/\s+/)[0] || "visitante")}</b>`;
  fecharAvisos();
  document.getElementById("sino-ponto").hidden = !pendencias().length;
  lateral.querySelector("#restaurar")?.addEventListener("click", () => aoRestaurar?.());
  lateral.querySelector("#sair")?.addEventListener("click", () => aoSair?.());
  lateral.querySelector("#admin-bjjcore")?.addEventListener("click", () => aoAdminBjjcore?.());
  lateral.querySelectorAll("a").forEach(a => a.addEventListener("click", () => abrirMenu(false)));
  fecharFolhas();
  tela.innerHTML = "";
  try {
    tela_.montar(tela, params, ctx, doMenu);
    limitarCampos(tela);
  } catch (e) {
    console.error(e);
    tela.innerHTML = `<div class="vazio grande"><h2>Algo deu errado</h2><p>${esc(e.message)}</p></div>`;
  }
  subirTitulo(tela_.titulo || doMenu?.nome || "BJJ Core");
  document.title = `${tela_.titulo || doMenu?.nome || "BJJ Core"} · BJJ Core`;
  tela.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

// "mostrar": sem ela o botão aparece sempre; com ela, só enquanto ela disser que sim
// (no painel logado: só enquanto houver dados de exemplo no banco).
let aoRestaurar = null, aoSair = null, rotuloRestaurar = "Restaurar dados de exemplo", mostrarRestaurar = null;
export function quandoRestaurar(fn, rotulo = "Restaurar dados de exemplo", mostrar = null) { aoRestaurar = fn; rotuloRestaurar = rotulo; mostrarRestaurar = mostrar; }
export function definirSair(fn) { aoSair = fn; }
// Superadmin na própria academia: botão "Admin BJJ Core" no menu (sem faixa no topo).
let aoAdminBjjcore = null;
export function definirAdminBjjcore(fn) { aoAdminBjjcore = fn; }
let emailLogado = "";
export function definirEmailLogado(email) { emailLogado = String(email || "").toLowerCase(); }

window.addEventListener("hashchange", desenhar);
// As telas se registram em js/telas/index.js, que chama desenhar() no fim.
import("./telas/index.js").catch(e => {
  console.error(e);
  tela.innerHTML = `<div class="card vazio grande"><h2>Não foi possível carregar o painel</h2>
    <p>Provavelmente o navegador guardou uma versão antiga dos arquivos. Recarregue com <b>Ctrl+Shift+R</b>.</p>
    <p class="muted" style="font-size:12px">${esc(e.message)}</p></div>`;
});
