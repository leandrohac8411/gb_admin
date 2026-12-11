// Tela de login do GB Admin: mesmo bloqueio do Diário (5 erros em 10 minutos = espera de 1 minuto).
import { entrar, redefinirSenha, criarConta } from "../nuvem/firebase.js";
import { mensagemDeErroLogin } from "../logica/portal-aluno.js";
import { toast, esc, abrirFolha } from "../ui/util.js";
import { icone } from "../menu.js";
import { MARCA_BJJCORE } from "../ui/logo.js";
import { vigiarInatividade } from "../logica/inatividade.js";
import { registrarFalha, registrarSucesso, esperaRestante, tentativasRestantes, normalizar } from "../logica/tentativas.js";

const CHAVE = "gb-admin:login";
const lerTentativas = () => { try { return normalizar(JSON.parse(localStorage.getItem(CHAVE))); } catch { return normalizar(null); } };
const gravarTentativas = t => { try { localStorage.setItem(CHAVE, JSON.stringify(t)); } catch { /* modo privado: fica só na memória */ } };
let tentativasMem = null;
const tentativas = () => tentativasMem || (tentativasMem = lerTentativas());
const salvarTentativas = t => { tentativasMem = t; gravarTentativas(t); };
let ultimoReset = 0;

const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Ícones do login (mesmo traço do Diário de Tatame).
const ic = {
  email: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6l8.5 7 8.5-7"/></svg>',
  senha: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg>',
  olho: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  olhoFechado: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path d="M4 20L20 4"/></svg>',
  entrar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M3 12h11M10 8l4 4-4 4"/></svg>'
};

// aviso: mensagem inicial (ex.: "Este e-mail não tem acesso").
export function montarLogin(el, { aviso = "" } = {}) {
  // Entrada é do BJJ Core (várias academias usam o mesmo endereço); a logo da academia aparece depois de entrar.
  const { logo, nome } = MARCA_BJJCORE;
  el.innerHTML = `
    <div class="lp">
      <div class="lp-poster">
      <aside class="lp-lado">
        <div class="lp-lado-marca"><img src="${esc(logo)}" alt=""><div><strong>${esc(nome)}</strong><span>Admin</span></div></div>
        <span class="lp-lado-regua" aria-hidden="true"></span>
        <h2>Gestão completa da sua <em>academia</em></h2>
        <p>Alunos, presenças, mensalidades, graduações e muito mais em um só lugar.</p>
        <ul class="lp-lado-itens">
          <li><span>${icone("alunos")}</span>Gestão<br>de alunos</li>
          <li><span>${icone("relatorios")}</span>Financeiro<br>e relatórios</li>
          <li><span>${icone("graduacoes")}</span>Graduações<br>e evolução</li>
        </ul>
      </aside>
      <div class="lp-fundo" aria-hidden="true"></div>
      <div class="lp-conteudo">
        <header class="lp-marca">
          <div class="lp-linha-marca">
            <img class="lp-logo" src="${esc(logo)}" alt="">
            <span class="lp-separador" aria-hidden="true"></span>
            <h1 class="lp-app">${esc(nome)}<span>Admin</span></h1>
          </div>
          <div class="lp-regua" aria-hidden="true"></div>
          <p class="lp-frase">Gestão da academia, do <em>tatame</em> ao caixa</p>
        </header>
        <div class="lp-desk-cab"><span class="lp-lado-regua" aria-hidden="true"></span><h2>Entrar no painel</h2><p>Acesso restrito à equipe da academia.</p></div>
        <form id="lg-f" class="lp-form" novalidate>
          <div class="lp-grupo"><label for="lg-email">E-mail</label>
            <div class="lp-campo">${ic.email}<input id="lg-email" type="email" placeholder="seu@email.com" autocomplete="username" inputmode="email" maxlength="254" autocapitalize="none" spellcheck="false" required></div></div>
          <div class="lp-grupo"><label for="lg-senha">Senha</label>
            <div class="lp-campo">${ic.senha}<input id="lg-senha" type="password" placeholder="Digite sua senha" autocomplete="current-password" maxlength="128" required>
              <button type="button" class="lp-olho" id="lg-olho" aria-label="Mostrar senha">${ic.olho}</button></div></div>
          <div class="lp-esqueci"><button type="button" id="lg-esqueci">Esqueci minha senha</button></div>
          <button class="lp-entrar" type="submit" id="lg-entrar">${ic.entrar}<span>ENTRAR</span></button>
        </form>
        <button type="button" class="lp-primeiro" id="lg-primeiro">Recebeu um convite? <b>Primeiro acesso</b></button>
        <p class="lp-aviso" id="lg-erro" role="status" aria-live="polite">${esc(aviso)}</p>
      </div>
      </div>
    </div>`;
  const $ = id => el.querySelector("#lg-" + id);
  const erro = t => { $("erro").textContent = t; };
  const botao = (t, travado) => { $("entrar").querySelector("span").textContent = t; $("entrar").disabled = travado; };
  $("olho").onclick = () => {
    const ver = $("senha").type === "password";
    $("senha").type = ver ? "text" : "password";
    $("olho").innerHTML = ver ? ic.olhoFechado : ic.olho;
    $("olho").setAttribute("aria-label", ver ? "Esconder senha" : "Mostrar senha");
  };

  let relogio = null;
  const mostrarBloqueio = () => {
    clearInterval(relogio);
    const atualizar = () => {
      if (!el.isConnected) return clearInterval(relogio);
      const falta = esperaRestante(tentativas(), Date.now());
      if (!falta) { clearInterval(relogio); botao("ENTRAR", false); erro(""); return; }
      botao(`AGUARDE ${Math.ceil(falta / 1000)}s`, true);
      erro("Muitas tentativas erradas. Por segurança, espere 1 minuto para tentar de novo.");
    };
    atualizar(); relogio = setInterval(atualizar, 1000);
  };
  if (esperaRestante(tentativas(), Date.now())) mostrarBloqueio();

  $("f").addEventListener("submit", async e => {
    e.preventDefault();
    if (esperaRestante(tentativas(), Date.now())) return mostrarBloqueio();
    const email = $("email").value.trim(), senha = $("senha").value;
    if (!email || !senha) return erro("Preencha e-mail e senha.");
    // Campos absurdos nem vão para o servidor.
    if (email.length > 254 || senha.length > 128 || !EMAIL_OK.test(email)) return erro("E-mail ou senha incorretos.");
    erro(""); botao("ENTRANDO…", true);
    try {
      await entrar(email, senha);
      salvarTentativas(registrarSucesso());
      vigiarInatividade({}).marcar(); // o prazo de 15 minutos começa agora, não no último uso antigo
      // Quem abre o painel é o aviso de "usuário mudou" (ver telas/index.js).
    } catch (err) {
      botao("ENTRAR", false);
      const codigo = err?.code || "";
      if (codigo === "auth/network-request-failed") return erro("Sem internet. Confira a conexão e tente de novo.");
      if (codigo === "auth/too-many-requests") {
        salvarTentativas({ falhas: tentativas().falhas, ate: Date.now() + 60_000 });
        return mostrarBloqueio();
      }
      if (codigo === "auth/user-disabled") return erro("Esta conta está desativada.");
      const t = registrarFalha(tentativas(), Date.now());
      salvarTentativas(t);
      if (esperaRestante(t, Date.now())) return mostrarBloqueio();
      const resta = tentativasRestantes(t, Date.now());
      erro(resta <= 2 ? `E-mail ou senha incorretos. Mais ${resta} tentativa${resta === 1 ? "" : "s"} e o acesso fica bloqueado por 1 minuto.` : "E-mail ou senha incorretos.");
      $("senha").value = ""; $("senha").focus();
    }
  });

  $("esqueci").onclick = async () => {
    const email = $("email").value.trim();
    if (!email) return erro("Digite seu e-mail acima para receber o link.");
    if (email.length > 254 || !EMAIL_OK.test(email)) return erro("Confira o e-mail digitado.");
    // Um pedido por minuto, para ninguém usar o botão para encher a caixa de e-mail de alguém.
    if (Date.now() - ultimoReset < 60_000) return erro("Já enviamos um link. Espere 1 minuto para pedir outro.");
    ultimoReset = Date.now();
    // Mesma resposta exista ou não a conta (não revela quais e-mails estão cadastrados).
    try { await redefinirSenha(email); } catch { /* mesma mensagem */ }
    toast("Se este e-mail tiver conta, enviamos um link para redefinir a senha.");
  };

  // Primeiro acesso (BJJ Core): quem recebeu um convite cria a senha com o e-mail convidado.
  // Depois de criar, a conta entra sozinha e a tela pede para confirmar o e-mail (telas/index.js).
  $("primeiro").onclick = () => abrirFolha((f, fechar) => {
    f.innerHTML = `<h3>Primeiro acesso</h3>
      <p class="muted" style="margin:0">Use o mesmo e-mail do convite que você recebeu da academia.</p>
      <form class="campos" novalidate>
        <div class="field cheio"><label for="pa-email">E-mail</label><input class="input" id="pa-email" type="email" autocomplete="username" value="${esc($("email").value.trim())}"></div>
        <div class="field cheio"><label for="pa-senha">Crie uma senha</label><input class="input" id="pa-senha" type="password" autocomplete="new-password" placeholder="Mínimo 8 caracteres" maxlength="128"></div>
        <div class="field cheio"><label for="pa-senha2">Repita a senha</label><input class="input" id="pa-senha2" type="password" autocomplete="new-password" maxlength="128"></div>
        <p class="aviso cheio" id="pa-erro" hidden></p>
        <div class="acoes cheio"><button type="button" class="btn ghost" id="pa-x">Cancelar</button><button class="btn" id="pa-ok">Criar acesso</button></div>
      </form>`;
    const q = s => f.querySelector(s), falha = t => { q("#pa-erro").textContent = t; q("#pa-erro").hidden = false; };
    q("#pa-x").onclick = fechar;
    q("form").onsubmit = async e => {
      e.preventDefault();
      const email = q("#pa-email").value.trim(), senha = q("#pa-senha").value;
      if (email.length > 254 || !EMAIL_OK.test(email)) return falha("Confira o e-mail.");
      if (senha.length < 8) return falha("A senha precisa ter pelo menos 8 caracteres.");
      if (senha !== q("#pa-senha2").value) return falha("As duas senhas não são iguais.");
      q("#pa-ok").disabled = true;
      try { await criarConta(email, senha); fechar(); toast("Acesso criado. Confira seu e-mail para confirmar."); }
      catch (err) { q("#pa-ok").disabled = false; falha(mensagemDeErroLogin(err?.code)); }
    };
  });
}
