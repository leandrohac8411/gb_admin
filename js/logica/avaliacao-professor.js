// Avaliação com estrelas pelo professor (modelo do GB App: 1 a 5 por posição).
// Adulto: semanal e rápida — só as posições trabalhadas na semana + uma frase.
// Kids: mensal — Comportamento no tatame (os critérios de sempre) + Treino (posições kids), cada um com comentário.
// Documento na nuvem: avaliacoesProfessor/{alunoId}_{periodo}_{professorId}; o aluno (ou a família) lê na hora.
import { segundaDaSemana, somarDias } from "./datas.js";
import { CRITERIOS } from "./familia.js";

export const POSICOES_ADULTO = ["Guarda fechada por cima", "Guarda fechada por baixo", "Passagem de guarda", "Guarda aberta",
  "Meia guarda por cima", "Meia guarda por baixo", "Queda ataque", "Queda defesa", "Montada ataque", "Montada defesa",
  "Costas ataque", "Costas defesa", "50/50 ataque"];
export const POSICOES_KIDS = ["Rolamento e queda", "Guarda", "Passagem de guarda", "Montada", "Costas", "Fuga de posição", "Defesa pessoal"];
export const MAX_POSICOES = 30, MAX_NOME_POSICAO = 40, MAX_COMENTARIO = 300;

// Lista da academia (Configurações → config.posicoes) ou a padrão.
export function posicoesDa(config, categoria) {
  const lista = (config?.posicoes?.[categoria] || []).map(x => String(x || "").trim().slice(0, MAX_NOME_POSICAO)).filter(Boolean);
  return lista.length ? [...new Set(lista)].slice(0, MAX_POSICOES) : categoria === "kids" ? [...POSICOES_KIDS] : [...POSICOES_ADULTO];
}

export const semanaDe = iso => segundaDaSemana(iso);
export const idAvaliacao = (alunoId, periodo, professorId) => `${alunoId}_${periodo}_${professorId}`;

const nota = n => Number.isInteger(n) && n >= 1 && n <= 5;
// "" se pode gravar; senão a frase do problema.
export function avaliacaoValida(v) {
  if (!v || typeof v.alunoId !== "string" || !v.alunoId) return "Aluno não encontrado.";
  if (v.tipo === "semana" ? !(/^\d{4}-\d{2}-\d{2}$/.test(v.periodo) && semanaDe(v.periodo) === v.periodo)
    : v.tipo === "mes" ? !/^\d{4}-\d{2}$/.test(v.periodo) : true) return "Período inválido: a semana começa na segunda.";
  const pos = Object.entries(v.posicoes || {}), comp = Object.entries(v.comportamento || {});
  if (pos.length > MAX_POSICOES || pos.some(([k]) => !k.trim() || k.length > MAX_NOME_POSICAO)) return "Posições demais ou com nome comprido.";
  if (pos.some(([, n]) => !nota(n)) || comp.some(([, n]) => !nota(n))) return "As estrelas vão de 1 a 5.";
  if (comp.some(([k]) => !CRITERIOS.includes(k))) return "Critério de comportamento desconhecido.";
  if (String(v.comentario || "").length > MAX_COMENTARIO || String(v.comentarioComportamento || "").length > MAX_COMENTARIO) return "Comentário até 300 letras.";
  if (!pos.length && !comp.length && !String(v.comentario || "").trim() && !String(v.comentarioComportamento || "").trim()) return "Dê ao menos uma estrela ou escreva uma frase.";
  return "";
}

// Presenças do espelho são da academia toda: só as aulas que ele deu (turma dele, escala e trocas).
const aulaDele = (e, id) => !e.dono || !e.eu?.id || e.dono(id.slice(0, id.lastIndexOf("_")), id.slice(id.lastIndexOf("_") + 1)) === e.eu.id;

const feitaPor = (feitas, tipo, periodo) => new Set((feitas || []).filter(f => f.tipo === tipo && f.periodo === periodo).map(f => f.alunoId));

// Adultos que treinaram na semana nas aulas que ele deu (espelho) ou na chamada/foto que ele mandou.
export function paraAvaliarSemana(e, hojeISO, feitas = []) {
  const ini = semanaDe(hojeISO), fim = somarDias(ini, 6), aulas = new Map();
  const somar = (id, ids) => {
    const data = id.slice(id.lastIndexOf("_") + 1);
    if (data < ini || data > fim) return;
    for (const a of new Set(ids || [])) aulas.set(a, (aulas.get(a) || new Set()).add(id));
  };
  for (const [id, ids] of Object.entries(e.espelho?.presencas || {})) if (aulaDele(e, id)) somar(id, ids);
  for (const p of e.pedidos || []) somar(p.id, p.alunoIds);
  const ok = feitaPor(feitas, "semana", ini);
  return [...aulas].filter(([id]) => e.alunos?.[id] && (e.alunos[id].categoria || "adulto") === "adulto")
    .map(([id, s]) => ({ id, ...e.alunos[id], aulas: s.size, feita: ok.has(id) }))
    .sort((x, y) => x.feita - y.feita || x.nome.localeCompare(y.nome, "pt-BR"));
}

// Crianças ativas que treinaram com ele nos últimos 30 dias (aulas dele ou a chamada/foto que ele mandou):
// cada professor avalia as das turmas que dá (Mini Campeões, Kids...). Quem falta no mês primeiro.
export function paraAvaliarMes(e, hojeISO, feitas = []) {
  const ok = feitaPor(feitas, "mes", hojeISO.slice(0, 7)), desde = somarDias(hojeISO, -29), dele = new Set();
  const somar = (id, ids) => { const data = id.slice(id.lastIndexOf("_") + 1); if (data >= desde && data <= hojeISO) for (const a of ids || []) dele.add(a); };
  for (const [id, ids] of Object.entries(e.espelho?.presencas || {})) if (aulaDele(e, id)) somar(id, ids);
  for (const p of e.pedidos || []) somar(p.id, p.alunoIds);
  return Object.entries(e.alunos || {}).filter(([id, a]) => dele.has(id) && a.categoria === "kids" && (a.status || "ativo") === "ativo")
    .map(([id, a]) => ({ id, ...a, feita: ok.has(id) }))
    .sort((x, y) => x.feita - y.feita || x.nome.localeCompare(y.nome, "pt-BR"));
}

// Por posição: a nota mais recente, a anterior (para a seta) e de quando é. Mais recentes primeiro.
export function evolucaoPosicoes(lista) {
  const porNome = new Map();
  for (const v of [...(lista || [])].sort((a, b) => b.periodo.localeCompare(a.periodo)))
    for (const [nome, n] of Object.entries(v.posicoes || {})) {
      const x = porNome.get(nome);
      if (!x) porNome.set(nome, { nome, nota: n, antes: null, quando: v.periodo });
      else if (x.antes == null) x.antes = n;
    }
  return [...porNome.values()].sort((a, b) => b.quando.localeCompare(a.quando));
}

// Painel: a mensal dos kids vira avaliação da ficha (mesmo formato de d.avaliacoes, com o Treino a mais).
// As semanais dos adultos ficam só na nuvem (o documento do painel tem limite de tamanho).
export function juntarAvaliacoesKids(d, docs) {
  d.avaliacoes ||= [];
  let mudou = false;
  for (const v of docs || []) {
    if (v.tipo !== "mes" || avaliacaoValida(v)) continue;
    const reg = { id: v.id, alunoId: v.alunoId, mes: v.periodo, notas: { ...(v.comportamento || {}) }, obs: v.comentarioComportamento || "",
      posicoes: { ...(v.posicoes || {}) }, obsTreino: v.comentario || "", origem: "professor", professorId: v.professorId, professorNome: v.professorNome || "" };
    const i = d.avaliacoes.findIndex(x => x.id === v.id);
    if (i >= 0 && JSON.stringify(d.avaliacoes[i]) === JSON.stringify(reg)) continue;
    if (i >= 0) d.avaliacoes[i] = reg; else d.avaliacoes.push(reg);
    mudou = true;
  }
  return { mudou };
}
