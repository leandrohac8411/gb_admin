// Portal do aluno (/aluno): as telas do Diário de Tatame, com login de aluno liberado pelo GB Admin.
// Navegação por hash (#rota/param1/param2), igual ao Diário.
import * as nuvem from "./nuvem.js";
import { menuInferior } from "./ui/icones.js";
import { esc, toast } from "./ui/util.js";
import { perfilInicial, acessoDoPerfil, chaveDoPerfil } from "./logica/perfis.js";
import { hojeISO } from "./logica/datas.js";
import { lembrarAcademia } from "../ui/logo.js";
import { definirAcademiaAtual } from "../logica/academia.js";
import { deveRegistrarEntrada } from "../logica/auditoria.js";

const $tela = document.getElementById("tela");
const $menu = document.getElementById("menu");

// Cada tela é um módulo em js/aluno/telas/<nome>.js que exporta default:
//   { menu: "inicio" | null, vivo: boolean, montar(el, params, ctx) -> (limpar?) }
const TELAS = ["inicio", "checkin", "grade", "diario", "aula", "turma", "evolucao", "perfil", "eventos", "pagamentos"];
const cache = {};
async function carregarTela(nome) {
  if (!cache[nome]) cache[nome] = (await import(`./telas/${nome}.js`)).default;
  return cache[nome];
}

// situacao: "carregando" | "login" | "verificar" | "naoLiberado" | "atualizando" | "suspensa" | "semResposta" | "pronto"
export const ctx = { nuvem, situacao: "carregando", usuario: null, acesso: null, estado: null };
let limparAtual = null, telaAtual = null, rotaAtual = "";

export function irPara(rota, ...params) {
  const hash = "#" + [rota, ...params.map(p => encodeURIComponent(p))].join("/");
  if (location.hash === hash) desenhar(); else location.hash = hash;
}

function lerRota() {
  const dec = p => { try { return decodeURIComponent(p); } catch { return ""; } };
  const [rota, ...params] = location.hash.replace(/^#/, "").split("/").map(dec);
  return { rota: TELAS.includes(rota) ? rota : "inicio", params };
}

export async function desenhar() {
  if (typeof limparAtual === "function") { limparAtual(); limparAtual = null; }
  if (ctx.situacao === "carregando" || (ctx.situacao === "pronto" && !ctx.estado?.pronto && !ctx.estado?.erro)) {
    $tela.className = "sem-menu"; $menu.hidden = true; $tela.innerHTML = '<p class="vazio">Carregando…</p>'; return;
  }
  if (ctx.situacao !== "pronto") {
    telaAtual = null;
    const entrar = (await import("./entrar.js")).default;
    $tela.className = "sem-menu login"; $menu.hidden = true; $tela.innerHTML = "";
    entrar.montar($tela, ctx);
    return;
  }
  if (ctx.estado.erro) {
    $tela.className = "sem-menu"; $menu.hidden = true;
    $tela.innerHTML = `<p class="aviso">${esc(ctx.estado.erro)}</p><button class="btn ghost" id="recarregar">Tentar de novo</button>`;
    $tela.querySelector("#recarregar").onclick = () => location.reload();
    return;
  }
  const { rota, params } = lerRota();
  const tela = await carregarTela(rota);
  const mesmaRota = location.hash === rotaAtual;
  const rolagem = mesmaRota ? window.scrollY : 0;
  rotaAtual = location.hash; telaAtual = tela;
  $tela.className = tela.classe || (tela.menu ? "" : "sem-menu");
  $tela.innerHTML = "";
  limparAtual = await tela.montar($tela, params, ctx);
  // Logo da academia (do GB Admin) no lugar da padrão, e lembrada no aparelho para a tela de entrar.
  const academia = ctx.estado?.academia;
  if (academia) {
    lembrarAcademia({ academia });
    if (academia.logo) $tela.querySelectorAll(".logo").forEach(x => { x.style.backgroundImage = `url("${academia.logo}")`; });
  }
  $menu.hidden = !tela.menu;
  if (tela.menu) $menu.innerHTML = menuInferior(tela.menu);
  window.scrollTo(0, rolagem);
}

// Dados novos chegaram: redesenha as telas "vivas" (formulários não, para não apagar o que se digita).
function dadosMudaram() {
  if (!telaAtual) desenhar(); else if (telaAtual.vivo && !document.querySelector(".folha")) desenhar();
}

window.addEventListener("hashchange", desenhar);
let diaDoDesenho = hojeISO();
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  const hoje = hojeISO();
  if (hoje !== diaDoDesenho) { diaDoDesenho = hoje; if (telaAtual?.vivo) desenhar(); }
});

// Entra: confere e-mail confirmado e acesso liberado pela academia; depois carrega os dados.
export async function iniciar(user) {
  if (ctx.estado?.parar) ctx.estado.parar();
  Object.assign(ctx, { usuario: null, acesso: null, estado: null });
  telaAtual = null;
  if (!user) { ctx.situacao = "login"; return desenhar(); }
  ctx.usuario = { uid: user.uid, email: (user.email || "").toLowerCase() };
  if (!user.emailVerified) { ctx.situacao = "verificar"; return desenhar(); }
  // Enquanto confere o acesso, mostra "Carregando…" (antes ficava a tela de login com o botão apagado).
  ctx.situacao = "carregando"; desenhar();
  try { ctx.acesso = await comPrazo(nuvem.lerAcesso(ctx.usuario.email)); }
  catch (e) { if (e?.message === PRAZO) { ctx.situacao = "semResposta"; return desenhar(); } ctx.acesso = null; }
  if (!ctx.acesso?.ativo) { ctx.situacao = "naoLiberado"; return desenhar(); }
  // BJJ Core: o acesso diz de qual academia é o aluno. Sem academia = acesso antigo, antes da migração.
  if (!ctx.acesso.academiaId) { ctx.situacao = "atualizando"; return desenhar(); }
  definirAcademiaAtual(ctx.acesso.academiaId);
  let academia;
  try { academia = await comPrazo(nuvem.lerAcademia(ctx.acesso.academiaId)); }
  catch (e) { if (e?.message === PRAZO) { ctx.situacao = "semResposta"; return desenhar(); } academia = null; }
  if (academia?.status !== "ativa") { ctx.situacao = "suspensa"; return desenhar(); }
  ctx.situacao = "pronto";
  // Família: abre no perfil escolhido por último neste aparelho (se ainda está no login), senão no principal.
  let guardado = null;
  try { guardado = localStorage.getItem(chaveDoPerfil(ctx.usuario.email)); } catch { /* modo privado */ }
  await abrirPerfil(perfilInicial(ctx.acesso, guardado));
  desenhar();
  // Auditoria: uma entrada a cada 4 horas por conta (quem abre e fecha o celular não enche a lista do dono).
  try { if (deveRegistrarEntrada(localStorage, "aluno", ctx.usuario.uid, Date.now())) nuvem.registrarEntrada(); } catch { /* modo privado */ }
  // Diário antigo (de antes do BJJ Core multiacademia): o aluno leva para dentro da academia em segundo plano.
  // Quem tem muitos treinos levava minutos, com a entrada travada. O diário aparece aos poucos (a tela ouve as mudanças).
  import("./migrar-diario.js").then(m => m.migrarDiarioAntigo(ctx.acesso.alunoId)).catch(e => console.error(e));
}

// Abre (ou troca) o perfil do login: o estado do portal passa a ser o do aluno escolhido.
async function abrirPerfil(id) {
  const { iniciarEstado } = await import("./estado.js");
  if (ctx.estado?.parar) ctx.estado.parar();
  const acesso = acessoDoPerfil(ctx.acesso, id);
  ctx.perfilAtual = acesso.alunoId;
  nuvem.definirQuem({ nome: acesso.nome, papel: "aluno", pessoaId: acesso.alunoId });
  ctx.estado = iniciarEstado({ ...ctx.usuario, nome: acesso.nome }, acesso, dadosMudaram);
}

// Menu da foto (família): troca de perfil, volta para o início e avisa de quem é o portal agora.
export async function trocarPerfil(id) {
  if (!ctx.acesso || id === ctx.perfilAtual) return;
  try { localStorage.setItem(chaveDoPerfil(ctx.usuario.email), id); } catch { /* modo privado */ }
  await abrirPerfil(id);
  telaAtual = null;
  if (location.hash && location.hash !== "#inicio") location.hash = ""; else desenhar();
  toast(`Vendo o perfil de ${String(acessoDoPerfil(ctx.acesso, id).nome || "").split(" ")[0]}`);
}

// Leitura que não volta em 20 s (internet ruim, banco travado): avisa em vez de deixar a tela parada.
const PRAZO = "sem-resposta";
const comPrazo = (promessa, ms = 20000) => Promise.race([promessa, new Promise((_, nao) => setTimeout(() => nao(new Error(PRAZO)), ms))]);

if (!nuvem.configurado) $tela.innerHTML = '<p class="aviso">O portal ainda não está configurado.</p>';
else nuvem.aoMudarUsuario(u => iniciar(u).catch(e => { console.error(e); ctx.situacao = "login"; desenhar(); }));
