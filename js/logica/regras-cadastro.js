// Regras de formulário usadas em várias telas (achadas no teste manual de 25/11/2026).

// Valor em reais digitado: de R$ 0,01 até "max", com no máximo 2 casas (centavos). null = inválido.
export function valorReais(texto, max) {
  const t = String(texto ?? "").trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const v = Number(t);
  return v >= 0.01 && v <= max ? v : null;
}

// Telefone é opcional; quando vem, precisa ter de 8 a 13 dígitos (fixo, celular ou com +55).
export function telefoneValido(texto) {
  const t = String(texto ?? "").trim();
  if (!t) return true;
  const n = t.replace(/\D/g, "").length;
  return n >= 8 && n <= 13 && !/[a-z]/i.test(t);
}

// Criança: outro contato para emergência (se não conseguir falar com o responsável). Sem telefone, não há.
export function outroContato(f) {
  const telefone = String(f?.ctelefone ?? "").trim();
  if (!telefone) return null;
  const c = { nome: String(f.cnome ?? "").trim(), parentesco: f.cparentesco || "", telefone };
  if (!c.nome) delete c.nome;
  if (!c.parentesco) delete c.parentesco;
  return c;
}

// Prospect vira aluno na categoria escolhida no cadastro ou, sem ela, na da turma da aula experimental.
export function categoriaDoProspect(p, turmas) {
  if (p?.categoria === "kids" || p?.categoria === "adulto") return p.categoria;
  const t = (turmas || []).find(x => x.id === p?.experimental?.turmaId);
  return t?.categoria === "kids" ? "kids" : "adulto";
}

// Evento que muda de público: quem continua inscrito e quem sai (ids de alunos que não existem mais somem).
export function inscritosDoPublico(inscritos, publico, alunosPorId) {
  const ficam = [], saem = [];
  for (const id of inscritos || []) {
    const a = alunosPorId[id];
    if (!a) continue;
    (publico === "todos" || (a.categoria || "adulto") === publico ? ficam : saem).push(id);
  }
  return { ficam, saem };
}

// Valor da mensalidade do aluno: vazio ou igual ao do plano = segue o plano; diferente = valor combinado
// com o dono (ex.: família toda com desconto). null = valor inválido.
export function valorDoAluno(texto, valorPlano) {
  if (!String(texto ?? "").trim()) return { valor: valorPlano, combinado: false };
  const v = valorReais(texto, 100000);
  if (v == null) return null;
  return { valor: v, combinado: v !== Number(valorPlano) };
}
