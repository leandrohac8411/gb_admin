// Modelos de documento/mensagem: troca {{campo}} pelos dados. Campo desconhecido fica visível.
import { dataLonga } from "../ui/util.js";
import { reais } from "../ui/util-admin.js";
import { nomeFaixa } from "../ui/faixa.js";
import { aulasNosUltimos } from "./relatorios.js";
import { contratanteDe } from "./contratante.js";
import { formatarCpf, formatarCnpj } from "./documentos-br.js";
import { cobrancaDoPlano } from "./cobranca.js";
import { presencasQueContam } from "./aula-livre.js";
import { ehTaxaMatricula } from "./taxa-matricula.js";
import { atrasadas, textoDoAtraso } from "./financeiro.js";

const PERIODOS = { 1: "mês", 3: "trimestre", 6: "semestre", 12: "ano" };

export const CAMPOS = ["nome", "primeiro", "crianca", "faixa", "plano", "valor", "desde", "data", "academia", "aulas30", "telefone",
  "contratante", "cpf", "endereco", "email", "aluno", "nascimento", "vencimento", "forma", "imagem", "cnpj", "enderecoAcademia", "responsavelAcademia", "cidade",
  "inicio", "vigencia", "periodo", "frequencia", "taxaMatricula", "renovacao", "contatoAcademia", "razaoSocial", "atraso"];

export function preencher(texto, vars) {
  return String(texto ?? "").replace(/\{\{\s*(\w+)\s*\}\}/g, (todo, k) => (vars[k] ?? todo));
}

export function varsDoAluno(a, d, hojeISO) {
  const plano = d.planos?.find(p => p.id === a.plano);
  return {
    nome: a.nome, primeiro: a.nome.split(" ")[0], faixa: nomeFaixa(a.faixa).toLowerCase(), plano: plano?.nome || a.plano,
    valor: reais(a.valor), desde: dataLonga(a.desde), data: dataLonga(hojeISO), academia: d.config?.academia?.nome || "academia",
    aulas30: String(aulasNosUltimos(a.id, presencasQueContam(d), hojeISO, 30)), telefone: a.telefone || "", crianca: "",
    // O que está em aberto e vencido, com os meses e o total; sem atraso, a mensalidade do plano.
    atraso: textoDoAtraso(atrasadas((d.mensalidades || []).filter(m => m.alunoId === a.id), hojeISO)) || `a mensalidade de ${reais(a.valor)}`
  };
}

// Criança: a mensagem é para o responsável ({{primeiro}} = responsável, {{crianca}} = criança).
export function varsParaContato(a, d, hojeISO) {
  const v = varsDoAluno(a, d, hojeISO);
  if (a.categoria !== "kids" || !a.responsavel) return v;
  return { ...v, nome: a.responsavel.nome, primeiro: a.responsavel.nome.split(" ")[0], crianca: a.nome.split(" ")[0], telefone: a.responsavel.telefone || v.telefone };
}

// Contrato: quem contrata (o aluno adulto ou o responsável da criança), o aluno e os dados da academia.
export function varsDoContrato(a, d, hojeISO) {
  const base = varsDoAluno(a, d, hojeISO), c = contratanteDe(a), ac = d.config?.academia || {};
  const plano = d.planos?.find(p => p.id === a.plano), meses = Math.max(1, Number(plano?.meses) || 1);
  const taxa = (d.mensalidades || []).find(m => m.alunoId === a.id && ehTaxaMatricula(m));
  const v = {
    ...base, telefone: c.telefone,
    contratante: c.nome, cpf: formatarCpf(c.cpf), endereco: c.endereco, email: c.email,
    aluno: a.categoria === "kids" ? a.nome : `${a.nome} (o próprio CONTRATANTE)`,
    nascimento: a.nascimento ? dataLonga(a.nascimento) : "",
    vencimento: String(a.vencimentoDia || d.config?.vencimentoPadrao || 10),
    forma: cobrancaDoPlano(plano) === "cartao" ? "cartão de crédito recorrente" : "Pix, dinheiro ou cartão na hora",
    imagem: a.autorizaImagem === false ? "não autoriza" : "autoriza",
    razaoSocial: ac.razaoSocial || "", cnpj: formatarCnpj(ac.cnpj || ""), enderecoAcademia: ac.endereco || "", responsavelAcademia: ac.responsavelLegal || "", cidade: ac.cidade || "",
    // Contrato v2: início, vigência e período do plano, frequência, taxa de matrícula, renovação e contato (LGPD).
    inicio: a.desde ? dataLonga(a.desde) : "", vigencia: meses === 1 ? "por prazo indeterminado (plano mensal)" : `${meses} meses`,
    periodo: PERIODOS[meses] || `período de ${meses} meses`, frequencia: "livre, nas turmas da grade compatíveis com o plano",
    taxaMatricula: taxa ? reais(taxa.valor) : "não cobrada",
    renovacao: meses === 1 ? "não se aplica (plano mensal por prazo indeterminado)" : cobrancaDoPlano(plano) === "cartao" ? "sim, com a cobrança recorrente autorizada no cartão" : "não",
    contatoAcademia: [ac.telefone, ac.email].filter(Boolean).join(" · ")
  };
  // Dado que falta não some do texto: o {{campo}} continua visível para a recepção completar.
  for (const k of Object.keys(v)) if (v[k] === "" || v[k] == null) delete v[k];
  return v;
}

// Cobrança do inadimplente (botão no nome, em Alunos): o modelo de finalidade Financeiro preenchido,
// no telefone de quem paga (o responsável, nas crianças). Sem modelo, o lembrete padrão.
const COBRANCA_PADRAO = "Oi, {{primeiro}}! Consta em aberto {{atraso}}. Se já pagou, é só desconsiderar. Qualquer dúvida, fale com a recepção.\n\n_Mensagem automática da {{academia}}._";
export function mensagemDeCobranca(a, d, hojeISO) {
  const v = varsParaContato(a, d, hojeISO);
  const modelo = (d.modelosMsg || []).find(m => m.id === "msg3") || (d.modelosMsg || []).find(m => m.finalidade === "Financeiro");
  return { telefone: v.telefone || "", texto: preencher(modelo?.texto || COBRANCA_PADRAO, v) };
}
