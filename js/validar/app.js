// Página /validar/#<código>: qualquer pessoa confere um contrato assinado pelo BJJ Core. Busca o registro
// público do aceite (validacoes/<código>) e pede ao servidor para conferir o selo (api/validar.php).
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "../nuvem/config.js";
import { codigoDaEntrada, formatarCodigo, dataHoraBrasilia } from "../logica/validacao.js";

const db = getFirestore(initializeApp(firebaseConfig));
const form = document.getElementById("vl-form"), campo = document.getElementById("vl-codigo"), saida = document.getElementById("vl-resultado");
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const aviso = (titulo, texto) => { saida.innerHTML = `<div class="vl-res erro"><div class="selo erro">!</div><h2>${titulo}</h2><p>${texto}</p></div>`; };

async function conferir(codigo) {
  saida.innerHTML = '<p class="fraco">Conferindo…</p>';
  let v = null;
  try {
    const s = await getDoc(doc(db, "validacoes", codigo));
    v = s.exists() ? s.data() : null;
  } catch (e) { console.error(e); return aviso("Sem conexão", "Não deu para conferir agora. Confira a internet e tente de novo."); }
  if (!v) return aviso("Código não encontrado", `Nenhum documento assinado tem o código ${esc(formatarCodigo(codigo))}. Confira se digitou certo.`);
  let valido = false;
  try {
    const r = await fetch("/api/validar.php", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(v) });
    if (!r.ok) throw new Error("validar " + r.status);
    valido = (await r.json()).valido === true;
  } catch (e) { console.error(e); return aviso("Sem conexão", "Não deu para conferir agora. Tente de novo em instantes."); }
  if (!valido) return aviso("Assinatura não confere", "Os dados guardados deste documento foram alterados. Não considere este registro como válido.");
  saida.innerHTML = `<div class="vl-res"><div class="selo">✓</div><h2>Assinatura válida</h2>
    <dl class="vl-dados">
      <dt>Assinado por</dt><dd>${esc(v.nome)}${v.cpf ? ` · CPF ${esc(v.cpf)}` : ""}</dd>
      <dt>Data e hora</dt><dd>${esc(dataHoraBrasilia(v.em))} (horário de Brasília)</dd>
      <dt>Documento</dt><dd>Contrato ${esc(v.numero)}</dd>
      <dt>Academia</dt><dd>${esc(v.academia)}</dd>
      <dt>Código</dt><dd class="ct-codigo">${esc(formatarCodigo(codigo))}</dd>
      <dt>Impressão digital do texto (SHA-256)</dt><dd class="vl-hash">${esc(v.hash)}</dd>
    </dl>
    <p class="fraco">O texto do contrato fica com a academia e com quem assinou. Este registro confirma quem aceitou, quando e qual documento.</p></div>`;
}

form.onsubmit = e => {
  e.preventDefault();
  const codigo = codigoDaEntrada(campo.value);
  if (!codigo) return aviso("Código incompleto", "O código tem 12 letras e números, como 7F3K-92QD-M4XA.");
  history.replaceState(null, "", `#${codigo}`);
  conferir(codigo);
};
const doLink = codigoDaEntrada(location.hash);
if (doLink) { campo.value = formatarCodigo(doLink); conferir(doLink); }
