// Página /conta: abre os links dos e-mails do login (Firebase › Authentication › Templates › URL de ação).
// Confirma o e-mail, cria a senha nova ou desfaz uma troca de e-mail, e mostra o botão de volta para o app.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, applyActionCode, checkActionCode, verifyPasswordResetCode, confirmPasswordReset
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { firebaseConfig } from "../nuvem/config.js";
import { lerAcao, destino, senhaOk } from "../logica/conta-acao.js";

const caixa = document.getElementById("caixa");
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const acao = lerAcao(location.search);

// Botões de volta: para o app de onde o e-mail saiu; sem essa informação, os três.
const voltar = () => acao.voltar
  ? `<a class="btn" href="${esc(acao.voltar)}">${esc(destino(acao.voltar))}</a>`
  : `<a class="btn" href="https://admin.bjjcore.com.br/">Entrar no painel</a>
     <a class="btn sec" href="https://aluno.bjjcore.com.br/">Portal do aluno</a>
     <a class="btn sec" href="https://professor.bjjcore.com.br/">Portal do professor</a>`;

const tela = (ok, titulo, texto, extra = "") => {
  caixa.innerHTML = `<div class="selo${ok ? "" : " erro"}" aria-hidden="true">${ok ? "✓" : "!"}</div>
    <h1>${esc(titulo)}</h1><p>${texto}</p>${extra}`;
};

const ERROS = {
  "auth/expired-action-code": "Esse link já venceu. Peça um novo pelo app (\"Reenviar e-mail\" ou \"Esqueci a senha\").",
  "auth/invalid-action-code": "Esse link já foi usado ou não vale mais. Peça um novo pelo app.",
  "auth/user-disabled": "Esse acesso está desativado. Fale com a academia.",
  "auth/user-not-found": "Não achamos esse acesso. Fale com a academia.",
  "auth/weak-password": "Essa senha é fraca demais. Tente uma mais longa."
};
const falhou = (e, titulo = "Não deu certo") => {
  console.error(e);
  tela(false, titulo, esc(ERROS[e?.code] || "Não consegui abrir o link. Confira a internet e tente de novo."), voltar());
};

async function confirmarEmail(auth) {
  try {
    await applyActionCode(auth, acao.codigo);
    tela(true, "E-mail confirmado!", "Pronto, seu acesso está liberado. Volte para o app e entre com seu e-mail e senha.", voltar());
  } catch (e) { falhou(e, "Não consegui confirmar"); }
}

async function novaSenha(auth) {
  let email;
  try { email = await verifyPasswordResetCode(auth, acao.codigo); } catch (e) { return falhou(e, "Link de senha inválido"); }
  caixa.innerHTML = `<h1>Crie sua senha nova</h1>
    <p class="fraco">Acesso: <b>${esc(email)}</b></p>
    <form id="f" novalidate>
      <label for="s1">Senha nova</label>
      <input id="s1" type="password" autocomplete="new-password" minlength="8" required>
      <label for="s2">Repita a senha</label>
      <input id="s2" type="password" autocomplete="new-password" minlength="8" required>
      <label class="ver"><input id="ver" type="checkbox"> Mostrar as senhas</label>
      <p class="aviso" id="aviso" role="alert"></p>
      <button class="btn" id="ok">Salvar senha</button>
    </form>`;
  const s1 = caixa.querySelector("#s1"), s2 = caixa.querySelector("#s2"), aviso = caixa.querySelector("#aviso"), ok = caixa.querySelector("#ok");
  caixa.querySelector("#ver").onchange = e => { s1.type = s2.type = e.target.checked ? "text" : "password"; };
  s1.focus();
  caixa.querySelector("#f").onsubmit = async ev => {
    ev.preventDefault();
    const erro = senhaOk(s1.value, s2.value);
    aviso.textContent = erro;
    if (erro) return;
    ok.disabled = true; ok.textContent = "Salvando…";
    try {
      await confirmPasswordReset(auth, acao.codigo, s1.value);
      tela(true, "Senha nova salva!", "Agora é só entrar no app com seu e-mail e a senha nova.", voltar());
    } catch (e) {
      if (e?.code === "auth/weak-password") { aviso.textContent = ERROS[e.code]; ok.disabled = false; ok.textContent = "Salvar senha"; }
      else falhou(e);
    }
  };
}

async function desfazerTroca(auth) {
  try {
    const info = await checkActionCode(auth, acao.codigo);
    await applyActionCode(auth, acao.codigo);
    tela(true, "E-mail de volta", `Seu acesso voltou a ser <b>${esc(info.data.email || "")}</b>. Se não foi você quem trocou, crie uma senha nova por "Esqueci a senha" no app.`, voltar());
  } catch (e) { falhou(e); }
}

if (!acao.modo || !acao.codigo) {
  tela(false, "Link incompleto", "Abra o link direto do e-mail, sem cortar nenhuma parte. Se não funcionar, peça um novo pelo app.", voltar());
} else {
  const auth = getAuth(initializeApp(firebaseConfig));
  auth.languageCode = "pt-BR";
  ({ verifyEmail: confirmarEmail, resetPassword: novaSenha, recoverEmail: desfazerTroca })[acao.modo](auth);
}
