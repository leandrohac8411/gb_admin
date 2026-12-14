// Portal do aluno com as telas do Diário de Tatame: monta, a partir do que vem do GB Admin (espelho,
// grade, check-ins) e do que o aluno escreveu (diário, metas), os dados no formato que o Diário usa.
import { aulaPrevista } from "./ciclo.js";
import { grausMax } from "../ui/faixa.js";
import { aulasDoAluno } from "./portal-aula-aluno.js";

export const LIMITE_AULA = 20000; // caracteres do texto de cada aula no banco (a regra confere)
const CAMPOS_FIXOS = ["id", "turmaId", "data", "fotoId", "fotoMini", "criadoEm", "livre"];

export function montarEstadoDiario({ portal, grade: g, diario, pendentes, prefs, kids = false, trocas = [], assuntos = [] }) {
  // Perfil de criança (família): só as turmas kids; adulto: só as adultas.
  const turmas = (kids ? g?.turmasKids : g?.turmas) || {}, ancoras = g?.ancoras || [];
  const grade = Object.entries(turmas).map(([id, t]) => ({ id, diaSemana: t.diaSemana, horario: t.horario, programa: t.programa, professor: t.professor || "", aula: t.aula || null, duracaoMin: Number(t.duracaoMin) || 60, modeloAulaId: t.modeloAulaId || "" }))
    .sort((a, b) => a.diaSemana - b.diaSemana || a.horario.localeCompare(b.horario));
  const curriculo = Object.fromEntries((g?.cronograma || []).map(s => [`${s.programa}-${s.semana}`, s]));

  const p = portal || {}, grausMaxDaFaixa = grausMax(p.faixa || "branca", kids), nGraus = Math.max(0, Math.min(grausMaxDaFaixa, Number(p.graus) || 0));
  const perfil = {
    nome: p.nome || "", faixa: { cor: p.faixa || "branca", desde: (p.desdeFaixa || "").slice(0, 7) },
    // Só o último grau tem data conhecida (a da última graduação no GB Admin).
    graus: Array.from({ length: nGraus }, (_, i) => (i === nGraus - 1 && p.ultimaGraduacao ? { numero: i + 1, data: p.ultimaGraduacao } : { numero: i + 1 })),
    metaSemanal: prefs?.metaSemanal || 2, metaAulasRoxa: p.metaFaixa || 0, desdeFaixa: p.desdeFaixa || "",
    proximoPasso: p.proximoPasso || null, nascimento: p.nascimento || null, sexo: p.sexo || null,
    peso: p.peso ?? null, telefone: p.telefone || "", plano: p.plano || "", foto: p.foto || null, fotoPerfilId: null,
    medalhas: Array.isArray(p.medalhas) ? p.medalhas : [],
    // Criança segue o sistema GBK (5 ou 11 graus); adulto, 4.
    kids, grausMax: grausMaxDaFaixa
  };

  // Uma aula por presença (do painel) ou check-in ainda pendente; o diário do aluno entra por cima.
  const escrito = Object.fromEntries((diario || []).map(x => [x.id, x]));
  const presencas = new Map();
  for (const x of [...(p.presencas || []), ...(pendentes || [])]) {
    const id = `${x.turmaId}_${x.data}`;
    if (!presencas.has(id)) presencas.set(id, x);
  }
  const aulas = [...presencas].map(([id, x]) => {
    const t = turmas[x.turmaId];
    const programa = t?.programa || x.programa || "a definir";
    const prevista = aulaPrevista(x.data, { programa, aula: t?.aula || null }, ancoras);
    const base = {
      id, turmaId: x.turmaId, data: x.data, horario: t?.horario || x.horario || x.hora || "",
      professor: t?.professor || "", duracaoMin: Number(t?.duracaoMin) || 60,
      prevista, realizada: { ...prevista }, foiPrevista: true,
      tecnicas: [], rolaSofri: [], dificuldade: null, aprendi: "", revisar: "",
      local: { verificado: true }
    };
    // Aula livre (ex.: sábado): fica no Diário, mas não conta nas metas (vem da turma, nunca do que o aluno gravou).
    return { ...base, ...(escrito[id] || {}), id, turmaId: x.turmaId, data: x.data, fotoId: `aula:${id}`, livre: t?.livre === true };
  });
  const roteiros = Object.fromEntries((g?.modelosAula || []).map(m => [m.id, m.blocos || []]));
  // Próximas aulas: quem vai dar de verdade (escala + trocas) e o assunto extra do professor.
  const quem = aulasDoAluno({ grade: g, trocas, assuntos });
  return { perfil, aulas, grade, curriculo, ancoras, roteiros, professorDaAula: quem.professor, assuntoDaAula: quem.assunto };
}

// O que vai para o banco: só as anotações da aula (sem id, turma, data e foto), em texto JSON.
export function aulaParaGravar(aula) {
  const limpa = Object.fromEntries(Object.entries(aula || {}).filter(([k]) => !CAMPOS_FIXOS.includes(k)));
  const txt = JSON.stringify(limpa);
  return txt.length <= LIMITE_AULA ? txt : null;
}
