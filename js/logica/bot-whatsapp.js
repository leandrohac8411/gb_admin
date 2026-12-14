// Bot do WhatsApp: o pedido de aula experimental que o api/bot.php deixa em entradaBot vira prospect
// (ou atualiza o prospect em aberto com o mesmo telefone). Também o estado e os números do cartão em Configurações.
import { diaSemana, dataValida } from "./datas.js";

export const ORIGEM_BOT = "WhatsApp";
export const HORAS_PARADO = 72;
const corta = (s, n) => String(s ?? "").trim().slice(0, n);
const digitos = t => String(t || "").replace(/\D/g, "");
const mesmoTelefone = (a, b) => { const x = digitos(a), y = digitos(b); return x.length >= 8 && y.length >= 8 && x.slice(-8) === y.slice(-8); };

export function juntarPedidosBot(d, pedidos, novoId, hojeISO) {
  d.prospects ||= [];
  const apagar = [];
  let mudou = false;
  for (const p of pedidos || []) {
    apagar.push(p.id);
    const turma = (d.turmas || []).find(t => t.id === p.turmaId);
    const nome = corta(p.nome, 80), telefone = corta(p.telefone, 20);
    if (!turma || !dataValida(p.data) || Number(turma.diaSemana) !== diaSemana(p.data) || nome.length < 3 || digitos(telefone).length < 10) continue;
    const experimental = { data: p.data, turmaId: turma.id };
    const obs = corta(p.obs, 300);
    const aberto = d.prospects.find(x => !["matriculado", "perdido"].includes(x.etapa) && mesmoTelefone(x.telefone, telefone));
    if (aberto) {
      aberto.experimental = experimental;
      if (["novo", "contato"].includes(aberto.etapa)) aberto.etapa = "experimental";
      if (obs && !String(aberto.obs || "").includes(obs)) aberto.obs = corta([aberto.obs, obs].filter(Boolean).join(" · "), 300);
    } else {
      const novo = { id: novoId("r"), nome, telefone, origem: ORIGEM_BOT, interesse: "Aula experimental pelo WhatsApp", obs,
        categoria: turma.categoria === "kids" ? "kids" : "adulto", etapa: "experimental", criadoEm: hojeISO, experimental };
      if (dataValida(p.nascimento) && p.nascimento <= hojeISO) novo.nascimento = p.nascimento;
      d.prospects.unshift(novo);
    }
    mudou = true;
  }
  return { mudou, apagar };
}

// Desligado (sem chave ou desligado), Aguardando o primeiro pedido, Funcionando, Parado há N dias (depois de 72 h).
export function estadoDoBot(config, status, agoraMs = Date.now()) {
  if (!config?.ativo || !config.chaveHash) return { codigo: "desligado", texto: "Desligado" };
  const ultimo = Date.parse(status?.ultimoPedido || "");
  if (!ultimo) return { codigo: "aguardando", texto: "Aguardando o primeiro pedido" };
  const horas = (agoraMs - ultimo) / 36e5;
  if (horas < HORAS_PARADO) return { codigo: "funcionando", texto: "Funcionando" };
  const dias = Math.floor(horas / 24);
  return { codigo: "parado", texto: `Parado há ${dias} dias`, dias };
}

export function numerosDoBot(d, status, hojeISO) {
  const mes = hojeISO.slice(0, 7), deBot = (d.prospects || []).filter(p => p.origem === ORIGEM_BOT);
  return { agendadas: Number(status?.porMes?.[mes]) || 0, matriculas: deBot.filter(p => p.etapa === "matriculado").length,
    deBot: deBot.length, recusados: Number(status?.recusadosPorMes?.[mes]) || 0 };
}

// Chave: "<academiaId>.<segredo>". O segredo (32 caracteres base64url) sai de 24 bytes aleatórios.
export function montarChave(academiaId, bytes) {
  const b64 = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const chave = `${academiaId}.${b64}`;
  return { chave, fim: chave.slice(-4) };
}
export async function hashDoSegredo(segredo) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(segredo));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, "0")).join("");
}

// "Testar agora": a resposta do api/bot.php?acao=saude em português, dizendo em que passo parou.
export function explicarTeste(codigo, j = {}) {
  if (codigo === 200 && j.ok) return j.ligado ? "Tudo certo: o servidor respondeu e o bot está ligado."
    : "O servidor respondeu, mas o bot está desligado: gere a chave ou ligue de novo.";
  if (codigo === 503) return "O servidor respondeu, mas falta instalar a chave do Firebase no Hostinger.";
  const det = String(j.detalhe || "");
  if (j.etapa === "token") return `O Google recusou a chave do Firebase instalada no Hostinger (${det}). Gere uma chave nova da conta de serviço e troque o arquivo.`;
  if (j.etapa === "firestore" && /SERVICE_DISABLED|has not been used/.test(det)) return `A API do Firestore está desligada no Google Cloud deste projeto (${det}).`;
  if (j.etapa === "firestore") return `A conta de serviço do Hostinger não tem permissão no Firestore (${det}). No Google Cloud › IAM, dê a ela o papel "Cloud Datastore User".`;
  return `O servidor não respondeu direito (${codigo}).`;
}
