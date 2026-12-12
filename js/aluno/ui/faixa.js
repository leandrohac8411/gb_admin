// Faixa desenhada no portal: o mesmo desenho do GB Admin (cores de adulto e kids, graus GBK).
// A cor e os graus vêm do painel; cor desconhecida vira branca.
import { faixaSVG as desenho, CORES_FAIXA, FAIXAS, FAIXAS_KIDS, nomeFaixa, faixaValida, ehFaixaKids } from "../../ui/faixa.js";

export const CORES = CORES_FAIXA;
export const NOMES = Object.fromEntries([...FAIXAS, ...FAIXAS_KIDS].map(f => [f, nomeFaixa(f).toLowerCase()]));
export const corDaFaixa = cor => (faixaValida(cor) ? cor : "branca");
export function proximaFaixa(cor, kids) {
  const c = corDaFaixa(cor), lista = ehFaixaKids(c, kids) ? FAIXAS_KIDS : FAIXAS;
  return lista[lista.indexOf(c) + 1] || null;
}

// Faixinha das pontas da barra "Aulas na faixa": cor da faixa, listra branca ou preta no meio
// (cinza e branca, cinza e preta...) e, na criança, sem a ponta preta (como na tabela GBK).
export function miniFaixa(faixa, kids) {
  const f = corDaFaixa(faixa), [base, listra] = f.split("-"), cor = CORES_FAIXA[base];
  const fundo = listra ? `linear-gradient(${cor} 0 35%, ${listra === "branca" ? "#ffffff" : "#111111"} 35% 65%, ${cor} 65%)` : cor;
  const borda = base === "branca" || listra === "branca" ? ";box-shadow:inset 0 0 0 1px #d9d4cf" : "";
  return `<span class="mb${ehFaixaKids(f, kids) ? " kids" : ""}" style="background:${fundo}${borda}"></span>`;
}

export function faixaSVG(graus = 0, { apagada = false, cor = "azul", kids } = {}) {
  const s = desenho(corDaFaixa(cor), graus, { kids });
  return apagada ? s.replace("<svg ", '<svg style="opacity:.45" ') : s;
}
