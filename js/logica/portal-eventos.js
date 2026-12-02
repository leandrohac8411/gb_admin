// Eventos no portal do aluno.
// Painel → portal: os próximos eventos de adultos (sem nomes nem pagamentos) vão no portalGrade/atual,
//   e o que é de cada aluno (inscrito, categoria, acompanhantes) vai no espelho portal/{alunoId}.
// Portal → painel: o aluno grava um pedido em inscricoesAluno/{alunoId_eventoId} ({ quer, acompanhantes });
//   ao abrir, o painel junta os pedidos nos inscritos (ordem de chegada, respeitando as vagas) e apaga.
// Graduação não tem inscrição pelo aluno: quem decide a lista é a academia.
import { categoriaDe, detalhe, precoAtual, textoLote, valorDoInscrito } from "./eventos.js";

const LIMITE_EVENTOS = 20;
const doAdulto = ev => ev.publico === "todos" || ev.publico === "adulto";
const podeIr = (ev, a) => a?.status === "ativo" && (ev.publico === "todos" || (a.categoria || "adulto") === ev.publico);
const aberto = (ev, hoje) => ev.tipo !== "Graduação" && ev.data >= hoje;

export const idInscricao = (alunoId, eventoId) => `${alunoId}_${eventoId}`;

export function espelhoEventos(d, hoje) {
  const proximos = (d.eventos || []).filter(ev => doAdulto(ev) && ev.data >= hoje)
    .sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora)).slice(0, LIMITE_EVENTOS);
  return {
    eventos: proximos.map(ev => ({ id: ev.id, titulo: ev.titulo, tipo: ev.tipo, data: ev.data, hora: ev.hora, local: ev.local || "",
      descricao: ev.descricao || "", vagas: Number(ev.vagas) || 0, ocupadas: (ev.inscritos || []).length,
      // Evento pago: o valor da vez (lote atual), em texto pronto.
      pago: !!precoAtual(ev, hoje), preco: textoLote(precoAtual(ev, hoje)) })),
    eventosAbertos: proximos.filter(ev => aberto(ev, hoje)).map(ev => ev.id)
  };
}

export function eventosDoAluno(d, aluno, hoje) {
  const r = {};
  for (const ev of d.eventos || []) {
    if (!doAdulto(ev) || ev.data < hoje || !podeIr(ev, aluno)) continue;
    const inscrito = (ev.inscritos || []).includes(aluno.id);
    if (!inscrito && ev.tipo !== "Campeonato") continue;
    const x = ev.detalhes?.[aluno.id] || {};
    r[ev.id] = { inscrito, categoria: ev.tipo === "Campeonato" ? categoriaDe(ev, aluno, hoje) : "", acompanhantes: Number(x.acompanhantes) || 0,
      pagou: !!x.pago, valor: inscrito ? valorDoInscrito(ev, aluno.id, hoje) : 0 };
  }
  return r;
}

// Junta os pedidos nos eventos (muda a lista de eventos). Todo pedido lido é apagado depois,
// aceito ou não: o aluno vê o resultado pelo espelho (inscrito ou não, esgotado).
export function juntarInscricoesAluno(eventos, pedidos, { alunos, hoje }) {
  const porId = new Map((alunos || []).map(a => [a.id, a])), evs = new Map((eventos || []).map(e => [e.id, e]));
  const recusados = [], apagar = [];
  let mudou = false;
  const ordem = [...(pedidos || [])].sort((a, b) => (Number(a.criadoEm) || 0) - (Number(b.criadoEm) || 0));
  for (const p of ordem) {
    apagar.push(p.id);
    const ev = evs.get(p.eventoId), a = porId.get(p.alunoId);
    const recusa = motivo => recusados.push({ alunoId: p.alunoId, eventoId: p.eventoId, motivo });
    if (!ev || !a || ev.tipo === "Graduação" || !doAdulto(ev) || !podeIr(ev, a)) { recusa("invalido"); continue; }
    ev.inscritos = Array.isArray(ev.inscritos) ? ev.inscritos : [];
    const dentro = ev.inscritos.includes(a.id);
    if (p.quer === true) {
      if (ev.data < hoje) { recusa("prazo"); continue; }
      if (!dentro && ev.inscritos.length >= (Number(ev.vagas) || 0)) { recusa("esgotado"); continue; }
      if (!dentro) {
        ev.inscritos.push(a.id); mudou = true;
        // Evento pago: guarda o valor do lote do dia da inscrição.
        const p = precoAtual(ev, hoje);
        if (p) detalhe(ev, a.id).valor = p.valor;
      }
      if (ev.tipo === "Confraternização") {
        const n = Math.max(0, Math.min(10, Math.floor(Number(p.acompanhantes) || 0))), x = detalhe(ev, a.id);
        if ((Number(x.acompanhantes) || 0) !== n || !("acompanhantes" in x)) { x.acompanhantes = n; mudou = true; }
      }
    } else if (p.quer === false) {
      if (!dentro) continue;
      if (ev.data <= hoje) { recusa("prazo"); continue; }
      if (ev.detalhes?.[a.id]?.pago) { recusa("pago"); continue; }
      ev.inscritos = ev.inscritos.filter(id => id !== a.id);
      if (ev.detalhes) delete ev.detalhes[a.id];
      mudou = true;
    } else recusa("invalido");
  }
  return { mudou, apagar, recusados };
}

// Portal: cada evento com a situação do aluno. Pedido ainda não processado pelo painel vale por cima do espelho.
export function eventosDoPortal(grade, meus, pedidos, hoje) {
  const abertos = new Set(grade?.eventosAbertos || []);
  const pedidoDe = new Map((pedidos || []).map(p => [p.eventoId, p]));
  return (grade?.eventos || []).filter(e => e.data >= hoje).map(e => {
    const meu = meus?.[e.id] || {}, p = pedidoDe.get(e.id), restantes = Math.max(0, (Number(e.vagas) || 0) - (Number(e.ocupadas) || 0));
    const podeInscrever = abertos.has(e.id) && e.tipo !== "Graduação";
    let situacao;
    if (p?.quer === true) situacao = "enviado";
    else if (p?.quer === false && meu.inscrito) situacao = "saindo";
    else if (meu.inscrito) situacao = "inscrito";
    else if (!podeInscrever) situacao = "aviso";
    else if (!restantes) situacao = "esgotado";
    else situacao = "livre";
    return { ...e, restantes, situacao, podeInscrever: podeInscrever && situacao !== "esgotado",
      categoria: meu.categoria || "", pagou: !!meu.pagou, valor: Number(meu.valor) || 0, acompanhantes: p?.quer === true ? Number(p.acompanhantes) || 0 : Number(meu.acompanhantes) || 0 };
  }).sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
}

export function resumoBotaoEventos(lista) {
  return {
    abertos: lista.filter(e => e.situacao === "livre").length,
    inscrito: lista.some(e => e.situacao === "inscrito" || e.situacao === "enviado")
  };
}
