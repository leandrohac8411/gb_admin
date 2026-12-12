// Painel do dono do BJJ Core: academia nova (dados iniciais e validação) e a linha de cada academia
// na lista (ativos do resumo, alerta do plano). Sem Firebase: só lógica.
import { CONTRATO_PADRAO } from "./contrato-padrao.js";
import { COLECOES } from "../dados-ficticios.js";
import { idDaAcademia, situacaoDoLimite } from "./academia.js";

export const PLANOS_BJJCORE = [
  { nome: "Até 50 alunos", limiteAlunos: 50, valor: 129 },
  { nome: "Até 100 alunos", limiteAlunos: 100, valor: 232 },
  { nome: "Até 150 alunos", limiteAlunos: 150, valor: 298 },
  { nome: "Até 250 alunos", limiteAlunos: 250, valor: 399 }
];

// O que a academia nova já recebe pronto (planos de mensalidade, perfis de acesso, modelos).
// Todo o resto começa vazio: nenhum aluno, turma, professor ou evento de exemplo, nem o currículo da GB.
const PRONTOS = new Set(["planos", "perfis", "modelosAula", "modelosDoc", "modelosMsg", "habilidades"]);

export function dadosIniciaisAcademia(gerar, { nome, cidade }) {
  const d = gerar();
  for (const c of COLECOES) {
    d[c] = PRONTOS.has(c) ? (d[c] || []).map(x => { const { exemplo, ...resto } = x || {}; return resto; }) : [];
  }
  if (!d.modelosDoc.some(m => m.id === CONTRATO_PADRAO.id)) d.modelosDoc.unshift({ ...CONTRATO_PADRAO });
  d.config = { ...d.config, ancoras: [], academia: { nome: String(nome || "").trim(), cidade: String(cidade || "").trim(), endereco: "", telefone: "", email: "" } };
  return d;
}

export function validarNovaAcademia({ nome, emailDono, limiteAlunos, existentes = [] }) {
  if (String(nome || "").trim().length < 3) return "Escreva o nome da academia.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(emailDono || "").trim())) return "Confira o e-mail do responsável.";
  if (!Number.isInteger(Number(limiteAlunos)) || Number(limiteAlunos) < 1) return "O limite de alunos precisa ser um número inteiro a partir de 1.";
  if (existentes.includes(idDaAcademia(nome))) return "Já existe uma academia com esse nome.";
  return "";
}

const dataDe = v => (typeof v?.toDate === "function" ? v.toDate().toISOString().slice(0, 10) : typeof v === "string" ? v.slice(0, 10) : "");

export function linhaDaAcademia(academia, resumo) {
  const ativos = Number(resumo?.alunosAtivos) || 0, limite = Number(academia.plano?.limiteAlunos) || 0;
  return {
    id: academia.id, nome: academia.nome, cidade: academia.cidade || "", plano: academia.plano || null,
    ativos, limite, situacao: situacaoDoLimite(ativos, limite), status: academia.status, criadaEm: dataDe(academia.criadaEm)
  };
}
