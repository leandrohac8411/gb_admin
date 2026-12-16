// Pagamentos no portal do aluno: o que o painel copia (só as mensalidades do próprio aluno), a situação
// mostrada no Início e na tela Pagamentos, o Pix "copia e cola" (padrão BR Code do Banco Central, sem
// banco integrado: o dinheiro cai na conta da academia) e o "já paguei" que o aluno manda pelo portal.
import { statusMensalidade } from "./financeiro.js";
import { mesesCobertos, somarMes } from "./lancamento.js";
import { noCartaoRecorrente } from "./cobranca.js";
import { somarDias, diasEntre } from "./datas.js";
import { loginDoAluno } from "./portal.js";
import { soMensalidades, ehTaxaMatricula } from "./taxa-matricula.js";

export const DIAS_AVISO = 5;
const numero = v => Math.round((Number(v) || 0) * 100) / 100;

export function espelhoFinanceiro(d, aluno, hojeISO) {
  const comp = hojeISO.slice(0, 7), desde = somarMes(comp, -12);
  const minhas = (d.mensalidades || []).filter(m => m.alunoId === aluno.id);
  const planoDe = m => (d.planos || []).find(p => p.id === (m.planoId || aluno.plano))?.nome || "";
  const aPagar = minhas.filter(m => !m.pagoEm).sort((x, y) => x.vencimento.localeCompare(y.vencimento))
    .map(m => ({ id: m.id, competencia: m.competencia, vencimento: m.vencimento, valor: numero(m.valor), ...(m.avisoPago ? { avisado: m.avisoPago } : {}), ...(ehTaxaMatricula(m) ? { tipo: m.tipo } : {}) }));
  const pagos = minhas.filter(m => m.pagoEm && m.competencia > desde)
    .sort((x, y) => y.competencia.localeCompare(x.competencia) || y.pagoEm.localeCompare(x.pagoEm))
    .map(m => ({ id: m.id, competencia: m.competencia, vencimento: m.vencimento, valor: numero(m.valor), pagoEm: m.pagoEm, forma: m.forma || "",
      meses: Math.max(1, Number(m.meses) || 1), plano: planoDe(m), ...(ehTaxaMatricula(m) ? { tipo: m.tipo } : {}) }));
  // Plano de mais meses pago que cobre este mês: "pago até" o último mês coberto.
  const cobre = minhas.filter(m => m.pagoEm && (Number(m.meses) || 1) > 1 && mesesCobertos(m).includes(comp))
    .map(m => mesesCobertos(m).at(-1)).sort().at(-1) || null;
  return { cobranca: noCartaoRecorrente(aluno, d.planos) ? "cartao" : "manual", cobertoAte: cobre, aPagar, pagos };
}

// tipo: atrasado | vence (até DIAS_AVISO dias) | aPagar | cartao | coberto | emDia. "mensalidade" = a mais urgente.
export function situacaoDoPortal(fin, hojeISO) {
  if (!fin) return { tipo: "emDia", mensalidade: null };
  const lista = fin.aPagar || [], atrasada = lista.find(m => statusMensalidade(m, hojeISO) === "atrasado");
  if (atrasada) return { tipo: "atrasado", mensalidade: atrasada };
  if (lista.length && fin.cobranca === "cartao") return { tipo: "cartao", mensalidade: lista[0] };
  if (lista.length) return { tipo: lista[0].vencimento <= somarDias(hojeISO, DIAS_AVISO) ? "vence" : "aPagar", mensalidade: lista[0] };
  return { tipo: fin.cobertoAte ? "coberto" : fin.cobranca === "cartao" ? "cartao" : "emDia", mensalidade: null };
}

// No Início, só o que pede ação: atrasado, ou vencendo logo (quem paga no cartão recorrente não precisa).
export function avisoDoInicio(fin, hojeISO) {
  const s = situacaoDoPortal(fin, hojeISO);
  return s.tipo === "atrasado" || s.tipo === "vence" ? s : null;
}

// Regra da academia: 3 semanas de atraso numa mensalidade tiram o acesso ao portal (o aluno e, na família,
// só aquele perfil). Volta sozinho quando a mensalidade é paga. Se o aluno avisou que pagou, espera a conferência.
export const DIAS_BLOQUEIO = 21;
export function atrasoQueBloqueia(d, aluno, hojeISO) {
  const limite = somarDias(hojeISO, -DIAS_BLOQUEIO);
  // A taxa de matrícula atrasada não pausa o portal (a regra é da mensalidade).
  return soMensalidades(d.mensalidades).filter(m => m.alunoId === aluno.id && !m.pagoEm && !m.avisoPago && m.vencimento <= limite)
    .sort((x, y) => x.vencimento.localeCompare(y.vencimento))[0] || null;
}
// Para o sino e a ficha: quem está sem portal por atraso, e há quantos dias.
export function bloqueadosPorAtraso(d, hojeISO) {
  return (d.alunos || []).filter(a => a.status === "ativo" && loginDoAluno(a)).flatMap(a => {
    const m = atrasoQueBloqueia(d, a, hojeISO);
    return m ? [{ id: a.id, nome: a.nome, vencimento: m.vencimento, dias: diasEntre(m.vencimento, hojeISO) }] : [];
  });
}

export const abaInicial = fin => (fin?.aPagar?.length ? "aPagar" : "pagos");

// ---- Pix copia e cola (BR Code estático, Manual do Pix do Banco Central) ----
export function crc16(texto) {
  let crc = 0xFFFF;
  for (const b of new TextEncoder().encode(texto)) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}
const campo = (id, valor) => `${id}${String(valor.length).padStart(2, "0")}${valor}`;
const simples = (t, max) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9 ]/g, "").replace(/\s+/g, " ").trim().slice(0, max);

export function brCodePix({ chave, nome, cidade, valor, txid }) {
  const k = String(chave || "").trim(), n = simples(nome, 25), c = simples(cidade, 15), v = numero(valor);
  if (!k || k.length > 77 || !n || !c || !(v > 0)) return "";
  const id = simples(txid, 60).replace(/ /g, "").slice(0, 25) || "***";
  const corpo = campo("00", "01") + campo("26", campo("00", "br.gov.bcb.pix") + campo("01", k)) + campo("52", "0000") + campo("53", "986")
    + campo("54", v.toFixed(2)) + campo("58", "BR") + campo("59", n) + campo("60", c) + campo("62", campo("05", id)) + "6304";
  return corpo + crc16(corpo);
}

// Pix de uma mensalidade: o mesmo código no portal do aluno e no painel (txid = mês + nome).
export const pixDaMensalidade = (pix, m, nome) => !pix?.chave ? "" :
  brCodePix({ chave: pix.chave, nome: pix.nome, cidade: pix.cidade, valor: m.valor, txid: `${m.tipo === "matricula" ? "MAT" : ""}${m.competencia}${nome}` });

// ---- "Já paguei" (academias/{id}/pagamentosAluno) ----
// O pedido marca a mensalidade (avisoPago = dia do aviso, horário de Brasília) para a recepção conferir
// no extrato e dar baixa. Pedido de mensalidade de outro aluno, já paga ou apagada: só some.
const diaBrasilia = ms => new Date(Number(ms) - 3 * 3600 * 1000).toISOString().slice(0, 10);
export function juntarAvisosPagamento(mensalidades, pedidos) {
  let mudou = false;
  for (const p of pedidos || []) {
    const m = (mensalidades || []).find(x => x.id === p.mensalidadeId && x.alunoId === p.alunoId);
    if (!m || m.pagoEm || m.avisoPago || !Number.isFinite(Number(p.criadoEm))) continue;
    m.avisoPago = diaBrasilia(p.criadoEm); mudou = true;
  }
  return { mudou, apagar: (pedidos || []).map(p => p.id) };
}
