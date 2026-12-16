// Feedback da aula para o professor: o aluno avalia no diário (cada técnica: saiu bem / às vezes / não saiu;
// a nota da aula de 1 a 5; com nota até 3, o que foi difícil; e um comentário) e o professor que deu a aula vê
// só os totais e os comentários, sem nome, já com 1 resposta (decisão do Leandro: melhor ter sempre um feedback;
// o aluno é avisado que em turma pequena dá para deduzir).
// Caminho: pedido do aluno (avaliacoesAula) → o painel junta em d.avaliacoesAula → espelho do professor (feedback).
import { diaSemana, somarDias } from "./datas.js";
import { donoDaAula } from "./escala.js";

export const MIN_RESPOSTAS = 1, DIAS_FEEDBACK = 90;
// Nota da aula: 5 = tranquila (entendeu tudo), 1 = muito difícil. Até 3 pergunta o que foi difícil.
export const NOTAS = [
  { valor: 1, nome: "Muito difícil" }, { valor: 2, nome: "Difícil" }, { valor: 3, nome: "Médio" },
  { valor: 4, nome: "Tranquila" }, { valor: 5, nome: "Muito tranquila" }
];
export const NOTA_DIFICIL = 3;
export const MOTIVOS_DIFICIL = ["Ritmo rápido", "Explicação", "Condicionamento", "Parceiro de treino"];
const MAX_TECNICAS = 20, MAX_NOME = 80, MAX_DIFICIL = 12, MAX_COMENTARIO = 280, RESULTADOS = ["bem", "asvezes", "nao"];
const nomeOk = n => typeof n === "string" && n.trim() !== "" && n.length <= MAX_NOME;
const notaOk = x => Number.isInteger(x) && x >= 1 && x <= 5;

// A nota nova, ou a das aulas antigas convertida: os rostos gravavam dificuldade (1 tranquila … 5 muito pesada).
export const notaDaAula = a => (notaOk(a?.nota) ? a.nota : notaOk(a?.dificuldade) ? 6 - a.dificuldade : null);

// O que sai do diário do aluno para o professor (nada das anotações pessoais).
// opcoes: o que a tela oferece em "O que foi difícil?" (tira o que ficou escondido, ex.: técnica removida).
export function avaliacaoDaAula(aula, { opcoes } = {}) {
  const tecnicas = {};
  for (const t of aula?.tecnicas || []) {
    if (Object.keys(tecnicas).length >= MAX_TECNICAS) break;
    if (nomeOk(t?.nome) && RESULTADOS.includes(t.resultado)) tecnicas[t.nome] = t.resultado;
  }
  const nota = notaDaAula(aula);
  const dificil = nota != null && nota <= NOTA_DIFICIL && Array.isArray(aula?.dificil)
    ? [...new Set(aula.dificil.filter(m => nomeOk(m) && (!opcoes || opcoes.includes(m))))].slice(0, MAX_DIFICIL) : [];
  const comentario = typeof aula?.comentario === "string" ? aula.comentario.trim().slice(0, MAX_COMENTARIO) : "";
  return { tecnicas, nota, dificil, comentario };
}
const vazia = a => !Object.keys(a.tecnicas).length && a.nota == null && !a.dificil.length && !a.comentario;

// Do diário do aluno: as avaliações dos últimos 90 dias que este aparelho ainda não mandou (ou que mudaram).
// "enviadas" guarda { aulaId: assinatura }. Pega também as aulas avaliadas antes de o feedback existir.
export function avaliacoesAEnviar(aulas, enviadas, hojeISO) {
  const desde = somarDias(hojeISO, -DIAS_FEEDBACK), out = [];
  for (const a of aulas || []) {
    if (!a?.turmaId || !a.data || a.data < desde || a.data > hojeISO) continue;
    const avaliacao = avaliacaoDaAula(a);
    if (vazia(avaliacao)) continue;
    const assinatura = JSON.stringify(avaliacao);
    if (enviadas?.[a.id] !== assinatura) out.push({ id: a.id, turmaId: a.turmaId, data: a.data, avaliacao, assinatura });
  }
  return out;
}

const pedidoOk = (d, p, desde, hojeISO) => {
  const turma = (d.turmas || []).find(t => t.id === p.turmaId);
  if (!turma || !(d.alunos || []).some(a => a.id === p.alunoId)) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.data || "") || p.data < desde || p.data > hojeISO || Number(turma.diaSemana) !== diaSemana(p.data)) return false;
  if (!p.tecnicas || typeof p.tecnicas !== "object" || Array.isArray(p.tecnicas)) return false;
  const pares = Object.entries(p.tecnicas);
  if (pares.length > MAX_TECNICAS || pares.some(([n, v]) => !nomeOk(n) || !RESULTADOS.includes(v))) return false;
  if (p.nota != null && !notaOk(p.nota)) return false;
  if (p.dificuldade != null && !notaOk(p.dificuldade)) return false;
  if (p.dificil != null && (!Array.isArray(p.dificil) || p.dificil.length > MAX_DIFICIL || !p.dificil.every(nomeOk))) return false;
  return p.comentario == null || (typeof p.comentario === "string" && p.comentario.length <= MAX_COMENTARIO);
};

// Resposta nova do mesmo aluno na mesma aula substitui a anterior; resposta vazia tira da soma.
// Todo pedido lido é apagado, menos o de data depois de hoje: painel aberto desde ontem ainda está com a data velha,
// e o pedido fica para a próxima junção. O que passou de 90 dias sai do painel.
export function juntarAvaliacoesAula(d, pedidos, hojeISO) {
  const desde = somarDias(hojeISO, -DIAS_FEEDBACK);
  d.avaliacoesAula ||= [];
  const antes = d.avaliacoesAula.length;
  d.avaliacoesAula = d.avaliacoesAula.filter(x => x.data >= desde);
  let mudou = d.avaliacoesAula.length !== antes;
  for (const p of pedidos || []) {
    if (!pedidoOk(d, p, desde, hojeISO)) continue;
    const id = `${p.turmaId}_${p.data}_${p.alunoId}`, i = d.avaliacoesAula.findIndex(x => x.id === id);
    const item = { id, turmaId: p.turmaId, data: p.data, alunoId: p.alunoId, tecnicas: { ...p.tecnicas },
      nota: notaDaAula(p), dificil: [...(p.dificil || [])], comentario: (p.comentario || "").trim() };
    if (vazia(item)) { if (i >= 0) { d.avaliacoesAula.splice(i, 1); mudou = true; } continue; }
    if (i >= 0) d.avaliacoesAula[i] = item; else d.avaliacoesAula.push(item);
    mudou = true;
  }
  return { mudou, apagar: (pedidos || []).filter(p => !(String(p.data) > hojeISO)).map(p => p.id) };
}

// Quem manda as avaliações do aparelho do aluno (a escuta do diário chama sincronizar a cada mudança).
// - Uma rodada por vez; mudança que chega no meio roda de novo no fim, com a lista mais nova.
// - Cada rodada fica presa ao aluno com que começou (trocar de conta na mesma aba não mistura alunos).
// - Envio que não responde no prazo (sinal ruim no tatame) não trava: fica para a próxima.
// - "Apagar anotações" marca RETIRAR antes de apagar; a avaliação vazia é reenviada até dar certo.
export const RETIRAR = "RETIRAR";
const AVALIACAO_VAZIA = () => ({ tecnicas: {}, nota: null, dificil: [], comentario: "" });
export function criarEnviador({ enviar, ler, gravar, hoje, prazoMs = 20000, avisar = () => {} }) {
  let pedido = null, rodando = null;
  const ultimas = new Map();
  const comPrazo = p => Promise.race([p, new Promise((_, nao) => setTimeout(() => nao(new Error("sem-resposta")), prazoMs))]);
  async function rodar({ alunoId, aulas }) {
    const marcar = (id, v) => { const e = ler(alunoId); if (v === undefined) delete e[id]; else e[id] = v; gravar(alunoId, e); };
    for (const [id, v] of Object.entries(ler(alunoId))) {
      if (v !== RETIRAR) continue;
      const i = id.lastIndexOf("_");
      try { await comPrazo(enviar(alunoId, id.slice(0, i), id.slice(i + 1), AVALIACAO_VAZIA())); marcar(id, undefined); }
      catch (e) { avisar("avaliação não retirada", id, e?.code || e?.message); }
    }
    for (const x of avaliacoesAEnviar(aulas, ler(alunoId), hoje())) {
      try { await comPrazo(enviar(alunoId, x.turmaId, x.data, x.avaliacao)); }
      catch (e) { avisar("avaliação não enviada", x.id, e?.code || e?.message); continue; }
      marcar(x.id, x.assinatura);
    }
  }
  function sincronizar(alunoId, aulas) {
    if (!alunoId) return Promise.resolve();
    if (aulas) ultimas.set(alunoId, aulas);
    pedido = { alunoId, aulas: ultimas.get(alunoId) || [] };
    rodando ||= (async () => {
      try { while (pedido) { const p = pedido; pedido = null; await rodar(p); } } finally { rodando = null; }
    })();
    return rodando;
  }
  const marcarRetirar = (alunoId, id) => { const e = ler(alunoId); e[id] = RETIRAR; gravar(alunoId, e); };
  return { sincronizar, marcarRetirar, retirar: (alunoId, id) => { marcarRetirar(alunoId, id); return sincronizar(alunoId); } };
}

// Totais das aulas que o professor deu (com as trocas) e os comentários em ordem alfabética
// (a ordem de chegada apontaria quem escreveu). Nunca leva quem respondeu.
export function feedbackDoProfessor(d, professorId, hojeISO) {
  const desde = somarDias(hojeISO, -DIAS_FEEDBACK), porAula = new Map(), dono = new Map();
  for (const x of d.avaliacoesAula || []) {
    if (x.data < desde || x.data > hojeISO) continue;
    const aula = `${x.turmaId}_${x.data}`;
    if (!dono.has(aula)) dono.set(aula, donoDaAula(d, x.turmaId, x.data));
    if (dono.get(aula) !== professorId) continue;
    (porAula.get(aula) || porAula.set(aula, []).get(aula)).push(x);
  }
  const out = {};
  for (const [aula, lista] of porAula) {
    if (lista.length < MIN_RESPOSTAS) continue;
    const tecs = new Map(), notas = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, dificil = new Map(), comentarios = [];
    let soma = 0, comNota = 0;
    for (const x of lista) {
      for (const [nome, v] of Object.entries(x.tecnicas || {})) {
        const t = tecs.get(nome) || tecs.set(nome, { nome, bem: 0, asvezes: 0, nao: 0 }).get(nome);
        t[v]++;
      }
      const nota = notaDaAula(x);
      if (nota != null) { notas[nota]++; soma += nota; comNota++; }
      for (const m of x.dificil || []) dificil.set(m, (dificil.get(m) || 0) + 1);
      if (x.comentario) comentarios.push(x.comentario);
    }
    const total = t => t.bem + t.asvezes + t.nao;
    out[aula] = { respostas: lista.length, tecnicas: [...tecs.values()].sort((a, b) => total(b) - total(a)),
      notas, media: comNota ? Math.round((soma / comNota) * 10) / 10 : null,
      dificil: [...dificil].map(([nome, n]) => ({ nome, n })).sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome, "pt-BR")),
      comentarios: comentarios.sort((a, b) => a.localeCompare(b, "pt-BR")) };
  }
  // Nota da aula anterior da mesma turma (dada por ele): o cartão mostra se subiu ou caiu.
  const ids = Object.keys(out).sort();
  for (const id of ids) {
    const turma = id.slice(0, id.lastIndexOf("_"));
    const antes = ids.filter(x => x < id && x.slice(0, x.lastIndexOf("_")) === turma && out[x].media != null).pop();
    if (antes && out[id].media != null) out[id].anterior = out[antes].media;
  }
  return out;
}

// "Revisar": às vezes + não saiu passam da metade de quem avaliou a técnica.
export const precisaRevisar = t => (t.asvezes + t.nao) * 2 > t.bem + t.asvezes + t.nao;
