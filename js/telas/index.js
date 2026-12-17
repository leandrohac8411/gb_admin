// Decide o que abrir (login, demonstração ou painel), cria o store, registra as telas e desenha.
import { registrar, desenhar, definirStore, quandoRestaurar, definirSair, definirEmailLogado, definirPermissoes, definirAdminBjjcore } from "../app.js";
import { criarStore } from "../store.js";
import { hojeISO } from "../logica/datas.js";
import { aplicarRegras } from "../logica/graduacao.js";
import { modoInicial } from "../logica/validar-nuvem.js";
import { decidirEntrada, definirAcademiaAtual, membroDoConvite, SUPERADMIN_UID, contarAtivos } from "../logica/academia.js";
import { telasPermitidas, perfilDoEmail, completarPerfis } from "../logica/equipe.js";
import { atualizarModelosMsg } from "../dados-extras.js";
import { perguntar, toast, esc, haFolhaAberta, abrirFolha } from "../ui/util.js";
import { criarSincronia } from "../logica/sincronia.js";
import { ligarStoreAoBanco } from "../logica/painel-store.js";
import { nomeDoMembro, precisaPerguntarNome, usuarioDoDono } from "../logica/usuarios.js";
import { semExemplos, temExemplos } from "../logica/baldes.js";
import { dadosIniciaisAcademia } from "../logica/bjjcore.js";
import { salvarComAviso } from "../logica/mesclar.js";
import { vigiarInatividade } from "../logica/inatividade.js";
import { criarSincroniaPortal } from "../logica/portal-sincronia.js";
import { mensalidadesQueFaltam } from "../logica/lancamento.js";
import { emLotes, deveRegistrarEntrada } from "../logica/auditoria.js";
import { MENU } from "../menu.js";
import { montarLogin } from "./login.js";
import dashboard from "./dashboard.js";
import alunos from "./alunos.js";
import aluno from "./aluno.js";
import agenda from "./agenda.js";
import checkins from "./checkins.js";
import graduacoes from "./graduacoes.js";
import financeiro from "./financeiro.js";
import * as gestao from "./gestao.js";
import * as operacao from "./operacao.js";
import * as admin from "./admin.js";
import eventos from "./eventos.js";
import auditoria from "./auditoria.js";
import evento from "./evento.js";
import escala from "./escala.js";

const elLogin = document.getElementById("login");
const elAdmin = document.getElementById("admin");
const elDemo = document.getElementById("faixa-demo");
const HOST_LOCAL = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);

// Primeiro estado do login (o Firebase demora um instante para lembrar quem estava logado).
const primeiroUsuario = fb => new Promise(ok => { const parar = fb.aoMudarUsuario(u => { parar(); ok(u); }); });

const CHAVE_INATIVO = "gb-admin:saiu-inativo";

function mostrarLogin(fb, aviso = "") {
  elAdmin.hidden = true; elDemo.hidden = true; elLogin.hidden = false;
  document.title = "Entrar · BJJ Core";
  definirModoBjjcore(""); // saiu: a próxima entrada começa do zero (nada de suporte "lembrado")
  montarLogin(elLogin, { aviso });
  // Entrou: recarrega para abrir o painel já com os dados da nuvem.
  fb.aoMudarUsuario(u => { if (u) location.reload(); });
}

// Telas simples antes do painel (confirmar e-mail, acesso suspenso), com a marca do BJJ Core.
function telaEntrada(fb, titulo, texto, botoes = []) {
  elAdmin.hidden = true; elDemo.hidden = true; elLogin.hidden = false;
  elLogin.innerHTML = `<div class="entrada-caixa"><img src="img/bjjcore.png" alt="BJJ Core"><h1>${esc(titulo)}</h1><p class="muted">${texto}</p>
    ${botoes.map(([id, rotulo, classe]) => `<button class="btn ${classe || ""}" id="en-${id}">${esc(rotulo)}</button>`).join("")}
    <button class="btn ghost" id="en-sair">Sair</button><p class="aviso" id="en-aviso" hidden></p></div>`;
  elLogin.querySelector("#en-sair").onclick = () => fb.sairELimpar();
  return id => elLogin.querySelector("#en-" + id);
}

const telaSuspensa = fb => telaEntrada(fb, "Acesso suspenso", "O acesso desta academia ao BJJ Core está suspenso. Fale com o BJJ Core para reativar.");

// Logado, mas falta confirmar o e-mail do convite (a regra só cria o membro com o e-mail confirmado).
function telaVerificar(fb, usuario) {
  const $ = telaEntrada(fb, "Confirme seu e-mail", `Enviamos um link para <b>${esc(usuario.email)}</b>. Abra o e-mail (veja também o spam), clique no link e depois toque em <b>Já confirmei</b>.`,
    [["ja", "Já confirmei"], ["reenviar", "Reenviar o e-mail", "sec"]]);
  const aviso = t => { $("aviso").textContent = t; $("aviso").hidden = !t; };
  let ultimo = 0;
  $("ja").onclick = async () => {
    try { if (await fb.conferirVerificacao()) location.reload(); else aviso("Ainda não consta a confirmação. Abra o link do e-mail e tente de novo."); }
    catch { aviso("Sem internet. Tente de novo."); }
  };
  $("reenviar").onclick = async () => {
    if (Date.now() - ultimo < 60_000) return aviso("Já enviamos. Espere 1 minuto para pedir de novo.");
    ultimo = Date.now();
    try { await fb.reenviarVerificacao(); toast("E-mail de confirmação reenviado."); } catch { aviso("Não deu para reenviar agora. Tente daqui a pouco."); }
  };
}

// BJJ Core multiacademia: decide em qual academia a conta entra (membros/{uid}), aceita o convite
// pendente e só então abre o painel daquela academia. O banco confere tudo de novo pelas regras.
async function entrarNaAcademia(fb, usuario) {
  elLogin.hidden = false; elAdmin.hidden = true;
  elLogin.innerHTML = `<div class="login-caixa"><h1>Carregando…</h1><p class="muted">Abrindo a sua academia.</p></div>`;
  const nuvem = await import("../nuvem/academias.js");
  const tentar = async f => { try { return await f(); } catch (e) { if (e?.code !== "permission-denied") throw e; return null; } };
  try {
    let membro = await tentar(() => nuvem.lerMembro(usuario.uid));
    const convite = membro ? null : await tentar(() => nuvem.lerConvite(usuario.email));
    let academia = membro ? await tentar(() => nuvem.lerAcademia(membro.academiaId)) : null;
    const superadmin = usuario.uid === SUPERADMIN_UID;
    // Dono do BJJ Core: o que ele escolheu por último nesta aba (painel do dono ou suporte numa academia).
    if (superadmin) {
      const modo = modoBjjcore();
      if (modo === "bjjcore") return abrirBjjcore(fb, usuario, { membro, academia });
      if (modo.startsWith("suporte:")) {
        const alvo = await nuvem.lerAcademia(modo.slice(8)).catch(() => null);
        if (alvo) return abrirPainelLogado(fb, usuario, { academia: alvo, membro: null, suporte: true });
        definirModoBjjcore("bjjcore");
        return abrirBjjcore(fb, usuario, { membro, academia });
      }
    }
    const d = decidirEntrada({ superadmin, emailVerificado: usuario.emailVerified, membro, convite, academia });
    if (d.tipo === "aceitar") {
      // O banco recusa o convite quando o e-mail já é aluno de outra academia (uma academia por conta).
      membro = await tentar(() => nuvem.aceitarConvite(usuario.uid, membroDoConvite(convite, usuario)));
      if (!membro) {
        await fb.sair();
        return mostrarLogin(fb, `O e-mail ${usuario.email} não tem acesso a esta academia no BJJ Core. Peça ao responsável para convidar outro e-mail.`);
      }
      nuvem.apagarConvite(usuario.email).catch(() => {});
      academia = await nuvem.lerAcademia(membro.academiaId);
      return academia?.status === "ativa" ? abrirPainelLogado(fb, usuario, { academia, membro }) : telaSuspensa(fb);
    }
    if (d.tipo === "painel") return abrirPainelLogado(fb, usuario, { academia, membro });
    if (d.tipo === "verificar") return telaVerificar(fb, usuario);
    if (d.tipo === "suspensa") return telaSuspensa(fb);
    if (d.tipo === "bjjcore") return abrirBjjcore(fb, usuario, { membro, academia });
    await fb.sair();
    return mostrarLogin(fb, `O e-mail ${usuario.email} não tem acesso a nenhuma academia no BJJ Core.`);
  } catch (e) { return falhaBanco(e); }
}

// Onde o dono do BJJ Core está nesta aba: "bjjcore" (painel do dono), "suporte:<id>" ou "" (a academia dele).
const CHAVE_MODO = "bjjcore:modo";
const modoBjjcore = () => { try { return sessionStorage.getItem(CHAVE_MODO) || ""; } catch { return ""; } };
const definirModoBjjcore = m => { try { if (m) sessionStorage.setItem(CHAVE_MODO, m); else sessionStorage.removeItem(CHAVE_MODO); } catch { /* segue */ } };
const irPara = (m, rota = "") => { definirModoBjjcore(m); location.hash = rota; location.reload(); };

// Painel do dono do BJJ Core: academias, planos, suspender/reativar, academia nova e suporte.
async function abrirBjjcore(fb, usuario, { membro, academia }) {
  elAdmin.hidden = true; elDemo.hidden = true; elLogin.hidden = false;
  document.title = "BJJ Core · Painel do dono";
  definirModoBjjcore("bjjcore");
  const [nuvem, { gerarDados }, { montarBjjcore }, { montarMigracao }] = await Promise.all([import("../nuvem/academias.js"), import("../dados-ficticios.js"), import("./bjjcore.js"), import("./migracao.js")]);
  await montarBjjcore(elLogin, {
    nuvem, gerarDados,
    sair: () => { definirModoBjjcore(""); fb.sairELimpar(); },
    entrarSuporte: (id, rota = "") => irPara(`suporte:${id}`, rota),
    // A academia do próprio dono do BJJ Core (a GB Sobradinho), se ele for membro de uma ativa.
    irParaMinhaAcademia: membro && academia?.status === "ativa" ? () => irPara("") : null,
    // Migração da GB Sobradinho (raiz do banco → academias/gb-sobradinho); some quando não há mais nada antigo.
    migracao: (alvo, redesenhar) => montarMigracao(alvo, { nuvem, usuario, redesenhar }).catch(e => console.error(e))
  });
}

// Faixa no topo do painel para o dono do BJJ Core: suporte (vendo outra academia) ou atalho ao painel do dono.
function faixaBjjcore(academia) {
  elDemo.hidden = false;
  elDemo.classList.add("suporte");
  elDemo.innerHTML = `<span>Você está vendo a academia <b>${esc(academia.nome)}</b> como BJJ Core.</span><button type="button" id="bc-voltar">Sair do suporte</button>`;
  elDemo.querySelector("#bc-voltar").onclick = () => irPara("bjjcore");
}

// Painel logado (etapa 2): tudo vem do banco e tudo volta para ele. Nada fica no localStorage;
// quem guarda a cópia offline é o próprio Firestore. Tudo dentro de academias/{id} (multiacademia).
async function abrirPainelLogado(fb, usuario, { academia, membro, suporte = false }) {
  definirAcademiaAtual(academia.id);
  // 15 minutos sem uso: a sessão cai (ninguém mexe num painel esquecido aberto).
  const vigia = vigiarInatividade({ aoExpirar: () => {
    try { sessionStorage.setItem(CHAVE_INATIVO, "1"); } catch { /* segue */ }
    fb.sairMantendoCopia();
  } });
  if (vigia.verificar()) return;
  for (const ev of ["pointerdown", "keydown", "touchstart", "wheel"]) addEventListener(ev, vigia.marcar, { capture: true, passive: true });
  setInterval(vigia.verificar, 30_000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) vigia.verificar(); });
  elLogin.hidden = false; elAdmin.hidden = true;
  elLogin.innerHTML = `<div class="login-caixa"><h1>Carregando…</h1><p class="muted">Buscando os dados da academia no banco.</p></div>`;
  const store = criarStore(hojeISO(), null);
  store.modo = "painel";
  store.academia = { id: academia.id, nome: academia.nome, plano: academia.plano || null, status: academia.status };
  store.membro = membro;
  store.superadmin = usuario.uid === SUPERADMIN_UID;
  // Suporte: o dono do BJJ Core dentro de outra academia (a faixa no topo avisa).
  store.suporte = suporte;
  const { lerAcademia } = await import("../nuvem/academias.js");
  const [{ ouvirPainel, gravarEscritas, prepararAcademiaSeVazia }, { gerarDados }] = await Promise.all([import("../nuvem/painel.js"), import("../dados-ficticios.js")]);
  // Academia sem documentos ainda (normalmente já vêm prontos do painel do dono): começa vazia, sem exemplos.
  try { await prepararAcademiaSeVazia(() => dadosIniciaisAcademia(() => gerarDados(hojeISO()), { nome: academia.nome, cidade: academia.cidade })); }
  catch (e) { return falhaBanco(e); }
  // Gravação recusada pelo banco: se a academia foi suspensa no meio do uso, para tudo e avisa.
  // Suspensa: a tela "Acesso suspenso" fica sozinha (sem o aviso de regras por cima, nem a tela de erro do banco).
  let suspensa = false;
  const conferirSuspensa = async e => {
    if (e?.code === "permission-denied" && !suspensa) {
      const a = await lerAcademia(academia.id).catch(() => null);
      if (a && a.status !== "ativa") { suspensa = true; store.pronto = false; telaSuspensa(fb); }
    }
    throw e;
  };
  // Auditoria: quem mexeu no quê (só o dono lê). Nome e perfil de quem está logado.
  const { registrarAuditoria } = await import("../nuvem/auditoria.js");
  const quemSou = () => {
    if (!membro && usuario.uid === SUPERADMIN_UID) return { nome: "BJJ Core (suporte)", papel: "superadmin", perfil: "BJJ Core" };
    const d = store.dados || {}, u = (d.usuarios || []).find(x => String(x.email || "").toLowerCase() === String(usuario.email || "").toLowerCase());
    const perfil = membro?.papel === "dono" ? "Administrador" : d.perfis?.find(p => p.id === u?.perfilId)?.nome || "Equipe";
    return { nome: u?.nome || nomeDoMembro(membro, usuario.email), papel: membro?.papel || (usuario.uid === SUPERADMIN_UID ? "superadmin" : "equipe"), perfil };
  };
  const ctl = ligarStoreAoBanco(store, {
    registrar: itens => emLotes(itens).forEach(lote => registrarAuditoria({ ...quemSou(), tipo: "editou", itens: lote })),
    // Sem nome de verdade (vazio, "Responsável" antigo ou começo do e-mail): aparece como Administrador.
    usuario: { nome: nomeDoMembro(membro, usuario.email) }, avisar: toast,
    gravar: (escritas, existentes) => salvarComAviso(gravarEscritas(escritas, existentes).catch(conferirSuspensa), null, msg => { if (!suspensa) toast(msg); })
  });
  // Redesenho vindo do banco (outra pessoa mudou algo): mantém a rolagem onde estava.
  const redesenhar = () => { const y = window.scrollY; desenhar(); window.scrollTo(0, y); };
  const sincronia = criarSincronia(store, { haFolhaAberta, desenhar: () => store.pronto && redesenhar(), mudou: ctl.mudou,
    // A configuração pode mudar em outro aparelho: as regras de graduação acompanham.
    aplicar: leitura => { ctl.aplicar(leitura); aplicarRegras(store.dados.config.regras, store.dados.config.regrasKids); } });
  let primeira, rostosOk, semRede = false;
  const pronta = new Promise(ok => { primeira = ok; });
  // Abre só com os dados confirmados pelo banco: a cópia do aparelho pode estar incompleta (abria como academia
  // vazia e pedia o nome do dono). Sem internet, depois de 8 segundos abre com a cópia mesmo.
  const esperaRede = setTimeout(() => { semRede = true; if (store.base) primeira(); }, 8000);
  pronta.then(() => clearTimeout(esperaRede));
  // Rostos chegam depois da tela: a foto da turma espera por eles (store.rostosCarregados).
  store.rostosProntos = false;
  // Espelho do portal só com dados confirmados pelo banco (a cópia do aparelho pode estar incompleta).
  store.dadosConfirmados = false;
  store.rostosCarregados = new Promise(ok => { rostosOk = ok; });
  // Leitura sem o painel/meta é do cache ainda vazio: espera a do servidor.
  // Mudança vinda do banco (outro aparelho, rosto novo): o espelho do portal também acompanha (só grava o que mudou).
  ouvirPainel(leitura => {
    if (!leitura.docs.meta) return;
    sincronia.receber(leitura);
    if (leitura.doServidor) store.dadosConfirmados = true;
    if (store.base && (leitura.doServidor || semRede)) primeira();
    if (leitura.rostosProntos && !store.rostosProntos) { store.rostosProntos = true; rostosOk(); }
    store.portal?.aposSalvar().catch(e => console.error(e));
  },
    // Leitura recusada (academia suspensa com o painel aberto): mesma conferência da gravação.
    e => conferirSuspensa(e).catch(err => { if (!suspensa) falhaBanco(err); }));
  await pronta;
  store.pronto = true;
  try { if (deveRegistrarEntrada(localStorage, "painel", usuario.uid, Date.now())) registrarAuditoria({ ...quemSou(), tipo: "entrou" }); } catch { /* sem localStorage */ }
  // Portal do aluno: depois de cada salvar, o espelho acompanha; ao abrir, os check-ins feitos pelos
  // alunos no celular entram na lista de presença. Uma falha aqui nunca derruba o painel.
  try {
    const portal = criarSincroniaPortal({ store, nuvem: await import("../nuvem/portal.js"), hoje: hojeISO(), academiaId: academia.id });
    const salvarPainel = store.salvar;
    store.salvar = (opcoes) => { const ok = salvarPainel(opcoes); if (ok !== false) store.espelhando = portal.aposSalvar().catch(e => console.error(e)); return ok; };
    store.portal = portal;
    // Falha no espelho aparece na tela (sem ele, alunos e professores não entram no portal).
    portal.aoAbrir().then(() => { if (store.pronto && !haFolhaAberta()) desenhar(); })
      .catch(e => { console.error(e); toast(`Portal: não consegui atualizar os acessos (${e?.code || e?.message || "erro"}).`); })
      // Enquanto o painel está aberto, a inscrição feita pelo portal entra na lista do evento na hora.
      .finally(() => {
        store.pararInscricoes = portal.ouvirInscricoes(() => { if (store.pronto && !haFolhaAberta()) desenhar(); });
        store.pararAvisosPagamento = portal.ouvirAvisosPagamento(() => { if (store.pronto && !haFolhaAberta()) desenhar(); });
        // Portal do professor: troca de aula e presença pela foto entram na hora com o painel aberto.
        store.pararTrocas = portal.ouvirTrocas(() => { if (store.pronto && !haFolhaAberta()) desenhar(); });
        store.pararPresencasProf = portal.ouvirPresencasProfessor(() => { if (store.pronto && !haFolhaAberta()) desenhar(); });
        store.pararEventosProf = portal.ouvirEventosProfessor(() => { if (store.pronto && !haFolhaAberta()) desenhar(); });
        store.pararParticipacaoProf = portal.ouvirParticipacoesProfessor(() => { if (store.pronto && !haFolhaAberta()) desenhar(); });
        // Avaliação da aula pelo aluno: soma e manda ao professor (só totais). Nada muda na tela do painel.
        store.pararAvaliacoesAula = portal.ouvirAvaliacoesAula();
        // Avaliação mensal dos kids feita pelo professor: vai para a ficha da criança.
        // Bot do WhatsApp: a experimental agendada pelo bot entra em Prospects na hora.
        store.pararPedidosBot = portal.ouvirPedidosBot(() => { if (store.pronto && !haFolhaAberta()) desenhar(); });
        store.pararAvaliacoesKids = portal.ouvirAvaliacoesKids(() => { if (store.pronto && !haFolhaAberta()) desenhar(); });
      });
  } catch (e) { console.error(e); }
  // Contratos aceitos pelo link único enquanto o painel estava fechado.
  import("./contrato-folha.js").then(m => m.buscarAssinaturas(store)).then(n => { if (n && store.pronto && !haFolhaAberta()) desenhar(); }).catch(e => console.error(e));
  // Resumo para o dono do BJJ Core (limite do plano): grava ao abrir e sempre que o número de ativos muda.
  const { gravarResumo } = await import("../nuvem/academias.js");
  let ativosGravados = -1;
  const conferirResumo = () => {
    const n = contarAtivos(store.dados.alunos);
    if (n !== ativosGravados) { ativosGravados = n; gravarResumo(n).catch(e => console.error(e)); }
  };
  const salvarComResumo = store.salvar;
  store.salvar = (opcoes) => { const ok = salvarComResumo(opcoes); if (ok !== false) conferirResumo(); return ok; };
  conferirResumo();
  elLogin.hidden = true; elAdmin.hidden = false;
  definirSair(async () => {
    if (await perguntar("Sair do painel?", "Você volta para a tela de login. Nada é apagado: os dados continuam salvos e aparecem de novo quando você entrar.", "Sair", "Cancelar")) fb.sairELimpar();
  });
  // Saiu em outra aba ou a sessão expirou: volta para o login.
  fb.aoMudarUsuario(u2 => { if (!u2) location.reload(); });
  definirEmailLogado(usuario.email);
  // Menu e telas pelo perfil (Permissões); o dono da academia e o dono do BJJ Core veem tudo.
  const superadmin = usuario.uid === SUPERADMIN_UID;
  // Na academia de um cliente (suporte), a faixa do topo avisa e tem "Sair do suporte";
  // na própria academia, o caminho para o Painel do dono é o botão "Admin BJJ Core" do menu.
  if (superadmin && suporte) faixaBjjcore(academia);
  else if (superadmin) definirAdminBjjcore(() => irPara("bjjcore"));
  definirPermissoes(() => {
    const d = store.dados, permitidas = telasPermitidas({ usuarios: d.usuarios, perfis: d.perfis, email: usuario.email, papel: membro?.papel, superadmin });
    const perfil = d.perfis?.find(p => p.id === perfilDoEmail(d.usuarios, usuario.email));
    // Auditoria: só o dono do BJJ Core (o dono da academia e a equipe não veem).
    const semAuditoria = s => new Set([...(s || MENU.flatMap(g => g.itens.map(i => i.rota)))].filter(r => r !== "auditoria"));
    return { permitidas: superadmin ? permitidas : semAuditoria(permitidas), papel: membro?.papel === "dono" ? "Administrador" : superadmin ? "BJJ Core" : perfil?.nome || "Equipe" };
  });
  definirStore(store);
  quandoRestaurar(async () => {
    if (!temExemplos(store.dados)) { toast("Não há mais dados de exemplo."); return; }
    if (!await perguntar("Apagar dados de exemplo?", "Saem os alunos de exemplo e tudo ligado a eles (presenças, mensalidades, graduações...), além de prospects, despesas, eventos e recados de exemplo. Planos, modelos, grade e professores ficam. Os dados reais não são tocados.", "Apagar", "Cancelar")) return;
    store.dados = semExemplos(store.dados);
    store.salvar();
    desenhar();
    toast("Dados de exemplo apagados");
  }, "Apagar dados de exemplo", () => temExemplos(store.dados));
  // Perfil Estagiário nas academias antigas: só o dono grava Perfis e modelos.
  // Modelos de mensagem com o texto de exemplo antigo ganham o aviso de mensagem automática.
  if ((membro?.papel === "dono" || superadmin) && [completarPerfis(store.dados.perfis), atualizarModelosMsg(store.dados.modelosMsg)].some(Boolean)) store.salvar({ sistema: true });
  gerarMensalidadesDoMes(store);
  registrarTelas();
  desenhar();
  perguntarNomeDoDono(store, usuario.email, membro, suporte);
  return store;
}

// Dono sem nome de verdade: pergunta uma vez como quer ser chamado (vira o cadastro dele em Permissões › Usuários).
// "Agora não" fica guardado neste aparelho; o nome pode ser posto depois em Permissões.
function perguntarNomeDoDono(store, email, membro, suporte) {
  const chave = `gb-nome-dispensado:${String(email).toLowerCase()}`;
  let dispensado = false;
  try { dispensado = localStorage.getItem(chave) === "1"; } catch { /* sem localStorage: pergunta */ }
  if (!precisaPerguntarNome({ usuarios: store.dados.usuarios, email, membro, suporte, dispensado })) return;
  const dispensar = () => { try { localStorage.setItem(chave, "1"); } catch { /* ignora */ } };
  abrirFolha((el, fechar) => {
    el.innerHTML = `<h3>Como você quer ser chamado?</h3>
      <p class="muted" style="margin:0">Seu nome aparece no topo do painel e em Permissões › Usuários, como Administrador.</p>
      <form class="campos" novalidate>
        <div class="field cheio"><label for="nd-nome">Seu nome</label><input class="input" id="nd-nome" autocomplete="name"></div>
        <div class="field cheio"><label for="nd-sexo">Saudação</label><select class="input" id="nd-sexo"><option value="M">Bem-vindo</option><option value="F">Bem-vinda</option></select></div>
        <p class="aviso cheio" id="nd-erro" hidden></p>
        <div class="acoes cheio"><button type="button" class="btn ghost" id="nd-x">Agora não</button><button class="btn">Salvar</button></div>
      </form>`;
    el.querySelector("#nd-x").onclick = () => { dispensar(); fechar(); desenhar(); };
    el.querySelector("form").onsubmit = e => {
      e.preventDefault();
      const nome = el.querySelector("#nd-nome").value.trim(), erro = el.querySelector("#nd-erro");
      if (nome.length < 2) { erro.textContent = "Escreva seu nome."; erro.hidden = false; return; }
      (store.dados.usuarios ||= []).push(usuarioDoDono({ id: store.novoId("u"), nome, sexo: el.querySelector("#nd-sexo").value, email }));
      store.salvar(); fechar(); desenhar(); toast(`Prazer, ${nome.split(/\s+/)[0]}!`);
    };
    setTimeout(() => el.querySelector("#nd-nome")?.focus(), 50);
  }, () => { dispensar(); desenhar(); });
}

// Ao abrir o painel: cria as mensalidades do mês que ainda faltam (Configurações › Gerar sozinho).
function gerarMensalidadesDoMes(store) {
  const comp = hojeISO().slice(0, 7), novas = mensalidadesQueFaltam(store.dados, comp);
  if (!novas.length) return;
  store.dados.mensalidades.push(...novas);
  store.salvar({ sistema: true });
  toast(`${novas.length} mensalidade${novas.length === 1 ? "" : "s"} do mês gerada${novas.length === 1 ? "" : "s"}`);
}

function falhaBanco(e) {
  console.error(e);
  const semPermissao = e?.code === "permission-denied";
  elAdmin.hidden = true; elLogin.hidden = false;
  elLogin.innerHTML = `<div class="login-caixa"><h1>Não consegui abrir os dados</h1><p class="muted">${semPermissao
    ? "O banco recusou o acesso. As regras do Firebase precisam ser publicadas (firebase deploy --only firestore:rules)."
    : "Confira a internet e recarregue a página."}</p></div>`;
}

// Demonstração (Firebase não configurado): dados fictícios só neste navegador.
function abrirDemo(fb) {
  elLogin.hidden = true; elAdmin.hidden = false;
  const store = criarStore(hojeISO());
  store.salvar();
  aplicarRegras(store.dados.config.regras, store.dados.config.regrasKids);
  store.modo = "demo";
  elDemo.hidden = false;
  elDemo.innerHTML = `<span>Demonstração: dados fictícios, nada vai para a nuvem.</span>${fb?.configurado ? '<button type="button" id="demo-entrar">Entrar com a conta</button>' : ""}`;
  elDemo.querySelector("#demo-entrar")?.addEventListener("click", () => mostrarLogin(fb));
  definirStore(store);
  quandoRestaurar(async () => {
    if (!await perguntar("Restaurar dados de exemplo?", "Tudo o que foi cadastrado ou alterado aqui volta para a academia de exemplo.", "Restaurar", "Cancelar")) return;
    store.restaurar(hojeISO());
    aplicarRegras(store.dados.config.regras, store.dados.config.regrasKids);
    desenhar();
    toast("Dados de exemplo restaurados");
  });
  gerarMensalidadesDoMes(store);
  registrarTelas();
  desenhar();
  return store;
}

function registrarTelas() {
  Object.entries({ dashboard, alunos, aluno, agenda, checkins, graduacoes, financeiro, eventos, evento,
    professores: gestao.professores, escala, acompanhamentos: gestao.acompanhamentos, cronogramas: gestao.cronogramas,
    "modelos-aula": gestao.modelosAula, habilidades: gestao.habilidades,
    planos: operacao.planos, contratos: operacao.contratos, prospects: operacao.prospects,
    comunicacao: operacao.comunicacao, relatorios: operacao.relatorios,
    documentos: admin.documentos, mensagens: admin.mensagens, permissoes: admin.permissoes, auditoria, config: admin.config }).forEach(([rota, tela]) => registrar(rota, tela));
}

async function iniciar() {
  let fb = null;
  try { fb = await import("../nuvem/firebase.js"); } catch (e) { console.error(e); }
  if (!fb && !HOST_LOCAL) {
    // Site publicado sem conseguir carregar o Firebase: nunca abre nada sem login.
    elLogin.hidden = false;
    elLogin.innerHTML = `<div class="login-caixa"><h1>Sem conexão</h1><p class="muted">Não consegui falar com o servidor. Confira a internet e recarregue a página.</p></div>`;
    return;
  }
  const configurado = !!fb?.configurado;
  const usuario = configurado ? await primeiroUsuario(fb) : null;
  const modo = modoInicial({ configurado, usuario });
  if (modo === "login") {
    let aviso = "";
    try { if (sessionStorage.getItem(CHAVE_INATIVO)) { aviso = "Sua sessão foi encerrada depois de 15 minutos sem uso. Entre de novo."; sessionStorage.removeItem(CHAVE_INATIVO); } } catch { /* segue */ }
    return mostrarLogin(fb, aviso);
  }
  if (modo === "entrar") return entrarNaAcademia(fb, usuario);
  abrirDemo(fb);
}

iniciar().catch(e => {
  console.error(e);
  elLogin.hidden = false;
  elLogin.innerHTML = `<div class="login-caixa"><h1>Não foi possível abrir</h1><p class="muted">${esc(e.message)}</p></div>`;
});
