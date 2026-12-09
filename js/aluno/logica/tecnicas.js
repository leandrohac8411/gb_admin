import { semanaDoCiclo } from "./ciclo.js";
// Junta as técnicas do currículo com as que já estão no formulário,
// sem perder as notas dadas e sem perder as técnicas adicionadas à mão.
export function mesclarTecnicas(doCurriculo, atuais) {
  const porNome = new Map(atuais.map(t => [t.nome, t]));
  const base = doCurriculo.map(t => ({ nome: t.nome, categoria: t.categoria, resultado: porNome.get(t.nome)?.resultado ?? null }));
  const nomes = new Set(doCurriculo.map(t => t.nome));
  const extras = atuais.filter(t => !nomes.has(t.nome))
    .map(t => ({ nome: t.nome, categoria: t.categoria, resultado: t.resultado ?? null, extra: true }));
  return [...base, ...extras];
}

// O que a aula vira no diário, sem precisar escrever: o que foi treinado (técnicas com nota)
// e o que revisar (primeiro o que não saiu, depois o que saiu às vezes).
export function resumoDaAula(aula) {
  const treinei = (aula?.tecnicas || []).filter(t => t.resultado);
  const revisar = [...treinei.filter(t => t.resultado === "nao"), ...treinei.filter(t => t.resultado === "asvezes")].map(t => t.nome);
  return { treinei, revisar };
}

// A aula tem técnicas e nenhuma recebeu nota: ela não conta no "Meu jogo".
export const faltaNota = tecnicas => tecnicas.length > 0 && !tecnicas.some(t => t.resultado);

// Dificuldade em 3 rostos. O banco continua de 1 a 5 (aulas antigas usam 2 e 4).
export const DIFICULDADES = [
  { valor: 1, rosto: "😌", nome: "Tranquila" },
  { valor: 3, rosto: "😤", nome: "Puxada" },
  { valor: 5, rosto: "🥵", nome: "Muito pesada" }
];
export const nivelDificuldade = d => (d == null ? null : d <= 2 ? 1 : d === 3 ? 3 : 5);

// Título da aula no Diário: tema livre > técnicas marcadas > tema do currículo da semana.
// Turma GB1 + GB2 não tem uma semana só: mostra o tema de cada programa pela semana do ciclo de cada um.
const temaDo = (curriculo, programa, semana, aula) => (semana && aula ? curriculo?.[`${programa}-${semana}`]?.[`aula${aula}`]?.tema || "" : "");
// "Defesa dos quatro apoios (avançado): variações e defesa" → "Defesa dos quatro apoios" (a lista do Diário).
const soPosicao = t => String(t || "").split(":")[0].replace(/\s*\([^)]*\)/g, "").trim();
// curto: só a posição de cada tema (lista); sem ele, o tema inteiro (tela da aula).
export function tituloDaAula(a, curriculo, ancoras, { curto = false } = {}) {
  const tema = (p, s, aula) => { const t = temaDo(curriculo, p, s, aula); return curto ? soPosicao(t) : t; };
  const r = a?.realizada || {};
  if (r.temaLivre) return r.temaLivre;
  if (a?.tecnicas?.length) return a.tecnicas.slice(0, 2).map(t => t.nome).join(" · ");
  if (r.programa === "GB1+GB2") {
    const partes = ["GB1", "GB2"].map(p => { const s = semanaDoCiclo(a.data, ancoras, p); return { p, s, tema: tema(p, s, r.aula) }; });
    if (!partes.some(x => x.tema)) return r.aula ? `Aula ${r.aula} · GB1 + GB2` : "Aula GB1 + GB2";
    if (curto) return partes.filter(x => x.tema).map(x => x.tema).join(" · ");
    return partes.map(x => `${x.p}: ${x.tema || (x.s ? `semana ${x.s}` : "a registrar")}`).join(" · ");
  }
  if (r.semana) return tema(r.programa, r.semana, r.aula) || `Semana ${r.semana} · aula ${r.aula ?? "?"}`;
  return "Aula registrada";
}

// Linha de baixo do Diário: programa e semana. Turma GB1 + GB2: a semana de cada programa.
export function semanaDaAula(a, ancoras) {
  const r = a?.realizada || {};
  if (r.programa === "GB1+GB2") {
    const s = ["GB1", "GB2"].map(p => [p, semanaDoCiclo(a.data, ancoras, p)]);
    return s.some(([, n]) => n) ? s.map(([p, n]) => (n ? `${p} sem. ${n}` : p)).join(" · ") : "GB1+GB2";
  }
  return r.programa ? `${r.programa}${r.semana ? ` sem. ${r.semana}` : ""}` : "";
}
