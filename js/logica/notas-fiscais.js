// Notas fiscais (NFS-e): as mensalidades pagas no mês, prontas para emitir no Emissor Nacional (gov.br)
// ou mandar ao contador. Desenho: docs/superpowers/specs/2026-12-16-notas-fiscais-design.md.
import { contratanteDe } from "./contratante.js";
import { cpfValido, formatarCpf } from "./documentos-br.js";
import { ehTaxaMatricula } from "./taxa-matricula.js";

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const mesTexto = comp => { const [a, m] = String(comp || "").split("-").map(Number); return m ? `${MESES[m - 1]} ${a}` : ""; };
const dataBR = iso => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "");
const valorBR = n => (Number(n) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function descricaoDaNota(m, aluno) {
  const quem = `aluno ${aluno?.nome || ""}`.trim();
  if (ehTaxaMatricula(m)) return `Taxa de matrícula — jiu-jítsu — ${quem}`;
  const meses = Number(m.meses) || 1;
  if (meses > 1) return `Plano de ${meses} meses de jiu-jítsu a partir de ${mesTexto(m.competencia)} — ${quem}`;
  return `Mensalidade de jiu-jítsu — ${mesTexto(m.competencia)} — ${quem}`;
}

// Pagas no mês (pela data do pagamento), com valor; em ordem de pagamento.
export function notasDoMes(d, mes) {
  const alunos = new Map((d.alunos || []).map(a => [a.id, a]));
  return (d.mensalidades || []).filter(m => m.pagoEm && m.pagoEm.slice(0, 7) === mes && Number(m.valor) > 0)
    .sort((a, b) => a.pagoEm.localeCompare(b.pagoEm) || String(a.id).localeCompare(String(b.id)))
    .map(m => {
      const aluno = alunos.get(m.alunoId), t = contratanteDe(aluno), cpf = String(t.cpf || "").replace(/\D/g, "");
      const valido = !!cpfValido(cpf);
      return { id: m.id, alunoId: m.alunoId, aluno: aluno?.nome || "", tomador: { nome: t.nome || aluno?.nome || "", cpf: valido ? formatarCpf(cpf) : "" },
        semCpf: !valido, valor: Number(m.valor), pagoEm: m.pagoEm, forma: m.forma || "", descricao: descricaoDaNota(m, aluno), nota: m.nota || null };
    });
}

export function resumoDasNotas(linhas) {
  const abertas = linhas.filter(l => !l.nota);
  return { aEmitir: abertas.length, valorAEmitir: abertas.reduce((s, l) => s + l.valor, 0), emitidas: linhas.length - abertas.length, semCpf: linhas.filter(l => l.semCpf).length };
}

// Texto para colar no Emissor Nacional, campo por campo.
export function textoDaNota(l) {
  return [`Tomador: ${l.tomador.nome}`, `CPF: ${l.semCpf ? "falta cadastrar na ficha" : l.tomador.cpf}`, `Descrição: ${l.descricao}`,
    `Valor: R$ ${valorBR(l.valor)}`, `Data do pagamento: ${dataBR(l.pagoEm)}`].join("\n");
}

// Planilha para o contador (vai para o csv() do painel).
export function planilhaDasNotas(linhas) {
  return [["Data do pagamento", "Tomador", "CPF", "Aluno", "Descrição", "Valor", "Forma", "Nota emitida", "Número da nota"],
    ...linhas.map(l => [dataBR(l.pagoEm), l.tomador.nome, l.tomador.cpf, l.aluno, l.descricao, valorBR(l.valor), l.forma, l.nota ? "sim" : "não", l.nota?.numero || ""])];
}

export function marcarEmitida(m, numero, hojeISO) { m.nota = { emitidaEm: hojeISO, numero: String(numero || "").trim().slice(0, 30) }; }
export function desmarcarEmitida(m) { delete m.nota; }

// Várias de uma vez (caixas na lista): só as escolhidas que ainda não têm nota; sem número. Devolve quantas marcou.
export function marcarVariasEmitidas(mensalidades, ids, hojeISO) {
  const escolhidas = new Set(ids);
  let n = 0;
  for (const m of mensalidades || []) if (escolhidas.has(m.id) && !m.nota) { marcarEmitida(m, "", hojeISO); n++; }
  return n;
}
