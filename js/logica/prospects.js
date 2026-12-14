import { idadeEm } from "./graduacao.js";
import { diaSemana } from "./datas.js";
// Funil de prospects: o que acontece quando um cartão é solto em outra coluna.
const ETAPAS_VALIDAS = ["novo", "contato", "experimental", "matriculado", "perdido"];

// "agendar": abre a escolha de dia e turma da aula experimental.
// "matricular": abre o cadastro do aluno (vira matriculado ao salvar).
// "mover": só troca a etapa. null: não faz nada (mesma coluna; matriculado não volta).
export function acaoAoSoltar(de, para) {
  if (de === para || de === "matriculado" || !ETAPAS_VALIDAS.includes(para)) return null;
  if (para === "experimental") return "agendar";
  if (para === "matriculado") return "matricular";
  return "mover";
}

// Cadastro do prospect: até 15 anos é kids (a recepção pode trocar). Sem nascimento, não decide.
export const IDADE_KIDS = 16;
export const categoriaPelaIdade = (nascimento, hojeISO) => (nascimento ? (idadeEm(nascimento, hojeISO) < IDADE_KIDS ? "kids" : "adulto") : null);

// Turmas daquele dia que servem para a experimental: só da categoria dele (sem categoria, todas), por horário.
export const turmasParaExperimental = (turmas, data, categoria) => (turmas || [])
  .filter(t => t.diaSemana === diaSemana(data) && (!categoria || (t.categoria === "kids" ? "kids" : "adulto") === categoria))
  .sort((a, b) => String(a.horario).localeCompare(String(b.horario)));
