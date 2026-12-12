// Contratante do contrato: o próprio aluno adulto ou, na criança, o responsável. CPF e endereço só
// são exigidos no cadastro novo (quem já estava cadastrado não trava ao editar); preenchido, é conferido.
import { cpfValido } from "./documentos-br.js";
import { emailValido } from "./portal.js";

export function problemaNoContratante({ cpf, endereco }, { novo }) {
  const temCpf = String(cpf ?? "").trim(), temEnd = String(endereco ?? "").trim();
  if (!temCpf) { if (novo) return "Informe o CPF do contratante."; }
  else if (!cpfValido(temCpf)) return "Confira o CPF.";
  if (novo && temEnd.length < 8) return "Informe o endereço completo.";
  return "";
}

export function problemaNoEmailResponsavel(texto, { novo }) {
  if (!String(texto ?? "").trim()) return novo ? "Informe o e-mail do responsável: é com ele que a família entra no portal." : "";
  return emailValido(texto) ? "" : "Confira o e-mail do responsável.";
}

export function contratanteDe(aluno) {
  if (aluno?.categoria === "kids") {
    const r = aluno.responsavel || {};
    return { nome: r.nome || "", cpf: r.cpf || "", endereco: r.endereco || "", email: r.email || "", telefone: r.telefone || "" };
  }
  return { nome: aluno?.nome || "", cpf: aluno?.cpf || "", endereco: aluno?.endereco || "", email: aluno?.emailPortal || "", telefone: aluno?.telefone || "" };
}
