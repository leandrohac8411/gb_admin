// Selo do contrato assinado ("Documento assinado eletronicamente") e código de verificação da página
// /validar/. O código e o selo são feitos pelo servidor (api/carimbo.php); aqui só formato e texto.
const CODIGO_OK = /^[A-HJ-NP-Z2-9]{12}$/; // 12 letras e números, sem I, O, 0 e 1
const escapar = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const dois = n => String(n).padStart(2, "0");

export const ENDERECO_VALIDAR = "bjjcore.com.br/validar";
export const codigoDaEntrada = s => { const c = String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); return CODIGO_OK.test(c) ? c : ""; };
export const formatarCodigo = c => String(c || "").match(/.{1,4}/g)?.join("-") || "";

export function dataHoraBrasilia(iso) {
  const t = Date.parse(iso || "");
  if (!Number.isFinite(t)) return "";
  const b = new Date(t - 3 * 3600000); // Brasília (UTC-3, sem horário de verão)
  return `${dois(b.getUTCDate())}/${dois(b.getUTCMonth() + 1)}/${b.getUTCFullYear()} às ${dois(b.getUTCHours())}:${dois(b.getUTCMinutes())}`;
}

export function htmlDoSelo({ nome, cpf, em, numero, academia, codigo }) {
  return `<div class="ct-selo"><b>Documento assinado eletronicamente</b>`
    + `<span>${escapar(nome)}${cpf ? ` · CPF ${escapar(cpf)}` : ""}</span>`
    + `<span>${escapar(dataHoraBrasilia(em))} (horário de Brasília)</span>`
    + `<span>Contrato ${escapar(numero)}${academia ? ` · ${escapar(academia)}` : ""}</span>`
    + `<span>Código de verificação: <b class="ct-codigo">${escapar(formatarCodigo(codigo))}</b></span>`
    + `<small>Confira a autenticidade em ${ENDERECO_VALIDAR}</small></div>`;
}

export async function sha256Hex(texto) {
  const b = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(texto)));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
}

// O que vai ao servidor para o selo da /validar/: dados do documento e a impressão digital do texto aceito.
export const pedidoDeValidacao = async (link, nome, textoFinal) =>
  ({ academia: link.academia || "", numero: link.numero || "", nome, cpf: link.cpf || "", hash: await sha256Hex(textoFinal) });
