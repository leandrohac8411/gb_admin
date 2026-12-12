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

export function faixaSVG(graus = 0, { apagada = false, cor = "azul", kids } = {}) {
  const s = desenho(corDaFaixa(cor), graus, { kids });
  return apagada ? s.replace("<svg ", '<svg style="opacity:.45" ') : s;
}
