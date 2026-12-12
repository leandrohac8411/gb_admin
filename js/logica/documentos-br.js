// CPF e CNPJ: confere os dígitos verificadores (cálculo da Receita) e formata. Guarda-se só os dígitos.
const digitos = t => String(t ?? "").replace(/\D/g, "");
const repetido = d => /^(\d)\1+$/.test(d);

function dvCpf(base) {
  let soma = 0;
  for (let i = 0; i < base.length; i++) soma += Number(base[i]) * (base.length + 1 - i);
  const r = (soma * 10) % 11;
  return r === 10 ? 0 : r;
}

export function cpfValido(texto) {
  const d = digitos(texto);
  if (d.length !== 11 || repetido(d)) return "";
  const a = dvCpf(d.slice(0, 9)), b = dvCpf(d.slice(0, 10));
  return a === Number(d[9]) && b === Number(d[10]) ? d : "";
}
export const formatarCpf = d => (/^\d{11}$/.test(d || "") ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : "");
// O link do contrato pode ser repassado: só os dígitos do meio aparecem.
export const mascararCpf = d => (/^\d{11}$/.test(d || "") ? `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**` : "");

function dvCnpj(base) {
  const pesos = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const r = pesos.reduce((s, p, i) => s + p * Number(base[i]), 0) % 11;
  return r < 2 ? 0 : 11 - r;
}
export function cnpjValido(texto) {
  const d = digitos(texto);
  if (d.length !== 14 || repetido(d)) return "";
  return dvCnpj(d.slice(0, 12)) === Number(d[12]) && dvCnpj(d.slice(0, 13)) === Number(d[13]) ? d : "";
}
export const formatarCnpj = d => (/^\d{14}$/.test(d || "") ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` : "");
