// Página /contrato/#<token>: o cliente lê o contrato da academia, escolhe sobre o uso de imagem e aceita.
// Sem login: as regras do banco só deixam aceitar uma vez, dentro do prazo. O IP e a hora vêm carimbados
// pelo servidor (api/carimbo.php).
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "../nuvem/config.js";
import { contratosLink } from "../nuvem/contratos-link.js";
import { tokenDaUrl, situacaoDoLink, podeAceitar, rodapeAceite } from "../logica/contrato-aceite.js";
import { htmlDoContrato } from "../logica/contrato-formato.js";
import { htmlDoSelo, pedidoDeValidacao } from "../logica/validacao.js";
import { emISO, textoComImagem } from "../logica/contrato-link.js";

const caixa = document.getElementById("caixa");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nuvem = contratosLink(getFirestore(initializeApp(firebaseConfig)));
const token = tokenDaUrl(location.hash);
const logoDaAcademia = l => /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(l || "");

const cabecalho = link => `<div class="ct-cab">${logoDaAcademia(link.logo) ? `<img src="${esc(link.logo)}" alt="">` : '<img class="padrao" src="../img/bjjcore.png" alt="">'}<div><b>${esc(link.academia)}</b><small>Contrato ${esc(link.numero)}</small></div></div>`;

function semLink() {
  caixa.innerHTML = `<div class="selo erro">!</div><h1>Este link não vale mais</h1><p>Ele pode ter vencido ou sido trocado por um novo. Peça um novo link à academia.</p>`;
}

function assinado(link) {
  const a = { ...link.assinatura, em: emISO(link.assinatura?.em) };
  caixa.innerHTML = `${cabecalho(link)}<div class="selo">✓</div><h1>Contrato aceito</h1>
    <div class="ct-texto ct-doc" lang="pt-BR">${htmlDoContrato(textoComImagem(link.texto, a.imagem))}</div>
    ${a.codigo ? htmlDoSelo({ ...a, numero: link.numero, academia: link.academia }) : `<p class="ct-rodape">${esc(rodapeAceite(a))}</p>`}
    <div class="ct-acoes"><button class="btn" id="ct-pdf">Salvar PDF</button></div>`;
  caixa.querySelector("#ct-pdf").onclick = () => window.print();
}

function pendente(link) {
  caixa.innerHTML = `${cabecalho(link)}<h1>Contrato de ${esc(link.contratante)}</h1>
    <p class="fraco">Leia com calma. Ao aceitar, guardamos seu nome, a data, a hora, o IP e o aparelho como registro da sua assinatura.</p>
    <div class="ct-texto ct-doc" lang="pt-BR" id="ct-texto">${htmlDoContrato(textoComImagem(link.texto, ""))}</div>
    <form class="ct-form" novalidate>
      <label>Uso de fotos e vídeos nas redes da academia</label>
      <div class="ct-escolha"><label><input type="radio" name="imagem" value="autoriza"> Autorizo</label><label><input type="radio" name="imagem" value="nao"> Não autorizo</label></div>
      <label class="ct-aceite"><input type="checkbox" id="ct-li"> Li o contrato e aceito as cláusulas.</label>
      <label for="ct-nome">Seu nome completo</label><input id="ct-nome" autocomplete="name" maxlength="120">
      <p class="aviso" id="ct-erro"></p>
      <button class="btn" id="ct-ok" disabled>Aceitar contrato</button>
    </form>`;
  const f = caixa.querySelector("form"), ok = f.querySelector("#ct-ok"), erro = f.querySelector("#ct-erro");
  const ler = () => ({ marcado: f.querySelector("#ct-li").checked, nome: f.querySelector("#ct-nome").value.trim(), imagem: f.querySelector("[name=imagem]:checked")?.value || "" });
  f.oninput = f.onchange = () => {
    ok.disabled = !podeAceitar(ler());
    caixa.querySelector("#ct-texto").innerHTML = htmlDoContrato(textoComImagem(link.texto, ler().imagem));
  };
  f.onsubmit = async e => {
    e.preventDefault();
    const v = ler();
    if (!podeAceitar(v)) return;
    ok.disabled = true; erro.textContent = "";
    try {
      // O servidor carimba IP, aparelho e hora e devolve o código de verificação com o selo da /validar/,
      // que leva a impressão digital (SHA-256) do texto aceito.
      const textoFinal = textoComImagem(link.texto, v.imagem);
      const pedido = { token, validacao: await pedidoDeValidacao(link, v.nome, textoFinal) };
      const r = await fetch("/api/carimbo.php", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(pedido) });
      if (!r.ok) throw new Error("carimbo " + r.status);
      // A hora do carimbo (em) entra no selo: fica guardada para o selo poder ser conferido depois.
      const { ip, aparelho, em, selo, codigo, validacao } = await r.json();
      await nuvem.assinarComValidacao(token, { nome: v.nome, imagem: v.imagem, carimboEm: em, ip, aparelho, selo, cpf: link.cpf || "" }, codigo, validacao);
      abrir();
    } catch (falha) {
      console.error(falha);
      erro.textContent = falha?.message === "carimbo 503" ? "A academia ainda não terminou de configurar a assinatura eletrônica. Avise a academia." : "Não deu para registrar agora. Tente de novo.";
      ok.disabled = false;
    }
  };
}

async function abrir() {
  if (!token) return semLink();
  let link = null;
  try { link = await nuvem.lerLink(token); }
  catch (e) {
    // Sem permissão = token que não é de nenhum contrato aceito pelas regras: mesmo aviso de link inválido.
    if (e?.code === "permission-denied") return semLink();
    console.error(e); caixa.innerHTML = `<div class="selo erro">!</div><h1>Sem conexão</h1><p>Não deu para abrir o contrato agora. Confira a internet e tente de novo.</p>`; return; }
  const s = situacaoDoLink(link, Date.now());
  if (s === "assinado") return assinado(link);
  if (s === "pendente") return pendente(link);
  semLink();
}

abrir();
