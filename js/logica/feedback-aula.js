// Feedback da aula para o professor: o aluno avalia no diário (cada técnica: saiu bem / às vezes / não saiu,
// e a dificuldade da aula) e o professor que deu a aula vê só os totais, sem nome, a partir de 3 respostas.
// Caminho: pedido do aluno (avaliacoesAula) → o painel junta em d.avaliacoesAula → espelho do professor (feedback).
import { diaSemana, somarDias } from "./datas.js";
import { donoDaAula } from "./escala.js";

export const MIN_RESPOSTAS = 3, DIAS_FEEDBACK = 90;
const MAX_TECNICAS = 20, MAX_NOME = 80, RESULTADOS = ["bem", "asvezes", "nao"];
const nomeOk = n => typeof n === "string" && n.trim() !== "" && n.length <= MAX_NOME;
const dificuldadeOk = x => Number.isInteger(x) && x >= 1 && x <= 5;
const nivel = x => (x <= 2 ? 1 : x === 3 ? 3 : 5);

// O que sai do diário do aluno: só técnicas com resultado (nada de anotação).
export function avaliacaoDaAula(aula) {
  const tecnicas = {};
  for (const t of aula?.tecnicas || []) {
    if (Object.keys(tecnicas).length >= MAX_TECNICAS) break;
    if (nomeOk(t?.nome) && RESULTADOS.includes(t.resultado)) tecnicas[t.nome] = t.resultado;
  }
  return { tecnicas, dificuldade: dificuldadeOk(aula?.dificuldade) ? aula.dificuldade : null };
}

const pedidoOk = (d, p, desde, hojeISO) => {
  const turma = (d.turmas || []).find(t => t.id === p.turmaId);
  if (!turma || !(d.alunos || []).some(a => a.id === p.alunoId)) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.data || "") || p.data < desde || p.data > hojeISO || Number(turma.diaSemana) !== diaSemana(p.data)) return false;
  if (!p.tecnicas || typeof p.tecnicas !== "object" || Array.isArray(p.tecnicas)) return false;
  const pares = Object.entries(p.tecnicas);
  if (pares.length > MAX_TECNICAS || pares.some(([n, v]) => !nomeOk(n) || !RESULTADOS.includes(v))) return false;
  return p.dificuldade == null || dificuldadeOk(p.dificuldade);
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
    const vazio = !Object.keys(p.tecnicas).length && p.dificuldade == null;
    if (vazio) { if (i >= 0) { d.avaliacoesAula.splice(i, 1); mudou = true; } continue; }
    const item = { id, turmaId: p.turmaId, data: p.data, alunoId: p.alunoId, tecnicas: { ...p.tecnicas }, dificuldade: p.dificuldade ?? null };
    if (i >= 0) d.avaliacoesAula[i] = item; else d.avaliacoesAula.push(item);
    mudou = true;
  }
  return { mudou, apagar: (pedidos || []).filter(p => !(String(p.data) > hojeISO)).map(p => p.id) };
}

// Totais das aulas que o professor deu (com as trocas), só com 3 respostas ou mais. Nunca leva quem respondeu:
// técnica marcada por menos de 3 alunos (as digitadas à mão, por exemplo) fica de fora, para não apontar ninguém.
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
    const tecs = new Map(), dificuldade = { 1: 0, 3: 0, 5: 0 };
    for (const x of lista) {
      for (const [nome, v] of Object.entries(x.tecnicas || {})) {
        const t = tecs.get(nome) || tecs.set(nome, { nome, bem: 0, asvezes: 0, nao: 0 }).get(nome);
        t[v]++;
      }
      if (dificuldadeOk(x.dificuldade)) dificuldade[nivel(x.dificuldade)]++;
    }
    const total = t => t.bem + t.asvezes + t.nao;
    out[aula] = { respostas: lista.length, tecnicas: [...tecs.values()].filter(t => total(t) >= MIN_RESPOSTAS).sort((a, b) => total(b) - total(a)), dificuldade };
  }
  return out;
}

// "Revisar": às vezes + não saiu passam da metade de quem avaliou a técnica.
export const precisaRevisar = t => (t.asvezes + t.nao) * 2 > t.bem + t.asvezes + t.nao;
