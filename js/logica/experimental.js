// Aula experimental: 14 dias corridos de treino grátis, contados da primeira aula feita (a primeira presença
// registrada como experimental). Depois disso o período encerra e ele não aparece mais para o professor marcar.
import { somarDias, diasEntre } from "./datas.js";
import { categoriaDoProspect } from "./regras-cadastro.js";

export const DIAS_EXPERIMENTAL = 14;

export function periodoExperimental(p, convidados, hojeISO) {
  const datas = [...new Set((convidados || []).filter(c => c.prospectId === p.id && c.data).map(c => c.data))].sort();
  if (!datas.length) return { inicio: "", fim: "", aulas: 0, dia: 0, encerrado: false };
  const inicio = datas[0], fim = somarDias(inicio, DIAS_EXPERIMENTAL - 1);
  return { inicio, fim, aulas: datas.length, dia: Math.min(diasEntre(inicio, hojeISO) + 1, DIAS_EXPERIMENTAL), encerrado: hojeISO > fim };
}

// Pode treinar nesta aula: mesma categoria e, se já começou, a data dentro dos 14 dias.
export const aptoNaAula = (x, turma, data) => x.categoria === (turma?.categoria === "kids" ? "kids" : "adulto") && (!x.inicio || (data >= x.inicio && data <= x.fim));

const daEquipe = (p, d, hojeISO) => { const per = periodoExperimental(p, d.convidados, hojeISO);
  return { id: p.id, nome: p.nome, categoria: categoriaDoProspect(p, d.turmas), inicio: per.inicio, fim: per.fim, encerrado: per.encerrado }; };

// Espelho dos professores: só nome, categoria e o período de quem ainda pode treinar (nada de telefone).
export function experimentaisDaEquipe(d, hojeISO) {
  return (d.prospects || []).filter(p => p.etapa === "experimental").map(p => daEquipe(p, d, hojeISO))
    .filter(x => !x.encerrado).map(({ encerrado, ...x }) => x);
}

export function experimentaisAptos(prospects, convidados, turmas, turma, data) {
  return (prospects || []).filter(p => p.etapa === "experimental").map(p => daEquipe(p, { convidados, turmas }, data))
    .filter(x => aptoNaAula(x, turma, data)).map(x => ({ id: x.id, nome: x.nome }));
}
