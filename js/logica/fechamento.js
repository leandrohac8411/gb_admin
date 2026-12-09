// Fechamento mensal dos professores (pagamento por aula dada).
// Aula dada = dia da grade com pelo menos uma presença; conta para o professor da turma, salvo exceção.
// Exceções em dados.aulasDadas, id "turma_data": { professorId } (substituição) e/ou { contar: true }
// (aula sem aluno que conta mesmo assim). Fechar o mês lança uma despesa "Professores" por professor.
import { diaSemana, somarDias } from "./datas.js";
import { ajustarExcecao, donoDaAula } from "./escala.js";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const ultimoDia = comp => { const [a, m] = comp.split("-").map(Number); return `${comp}-${String(new Date(Date.UTC(a, m, 0)).getUTCDate()).padStart(2, "0")}`; };
const idAula = (turmaId, data) => `${turmaId}_${data}`;

export function aulasDoMes(d, comp, hojeISO) {
  const fim = [ultimoDia(comp), hojeISO].sort()[0], excecoes = new Map((d.aulasDadas || []).map(x => [x.id, x]));
  const presentes = new Map();
  for (const c of d.checkins || []) {
    if (!c.data?.startsWith(comp)) continue;
    const id = idAula(c.turmaId, c.data);
    (presentes.get(id) || presentes.set(id, new Set()).get(id)).add(c.alunoId);
  }
  const convidados = new Map();
  for (const c of d.convidados || []) if (c.data?.startsWith(comp)) { const id = idAula(c.turmaId, c.data); convidados.set(id, (convidados.get(id) || 0) + 1); }
  const aulas = [];
  for (let dia = `${comp}-01`; dia <= fim; dia = somarDias(dia, 1)) {
    for (const t of d.turmas || []) {
      if (Number(t.diaSemana) !== diaSemana(dia)) continue;
      const id = idAula(t.id, dia), ex = excecoes.get(id), alunos = presentes.get(id)?.size || 0, nConv = convidados.get(id) || 0;
      aulas.push({ id, turmaId: t.id, data: dia, horario: t.horario, programa: t.programa, categoria: t.categoria || "adulto",
        alunos, convidados: nConv, professorDaTurma: t.professorId || null, professorId: ex?.aberta ? null : ex?.professorId || t.professorId || null, contou: alunos > 0 || nConv > 0 || !!ex?.contar });
    }
  }
  return aulas.sort((x, y) => x.data.localeCompare(y.data) || x.horario.localeCompare(y.horario));
}

export function resumoFechamento(d, comp, hojeISO) {
  const aulas = aulasDoMes(d, comp, hojeISO), por = new Map();
  for (const a of aulas) {
    if (!a.contou || !a.professorId) continue;
    (por.get(a.professorId) || por.set(a.professorId, []).get(a.professorId)).push(a);
  }
  const professores = [...por].map(([professorId, lista]) => {
    const p = (d.professores || []).find(x => x.id === professorId), valorAula = Number(p?.valorAula) || 0;
    return { professorId, nome: p?.nome || "Professor removido", aulas: lista.length, valorAula, total: Math.round(lista.length * valorAula * 100) / 100, semValor: !valorAula };
  }).sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"));
  return { comp, aulas, professores, total: professores.reduce((s, p) => s + p.total, 0), semProfessor: aulas.filter(a => a.contou && !a.professorId).length };
}

export function despesasDoFechamento(resumo, comp, novoId) {
  const mes = MESES[Number(comp.slice(5)) - 1];
  return resumo.professores.filter(p => p.total > 0).map(p => ({ id: novoId("dp"), data: ultimoDia(comp), categoria: "Professores",
    descricao: `Aulas de ${mes} · ${p.nome} (${p.aulas} aula${p.aulas === 1 ? "" : "s"})`, valor: p.total, pago: false, fechamento: comp, professorId: p.professorId }));
}

export const mesFechado = (despesas, comp) => (despesas || []).some(x => x.fechamento === comp);

const ajustar = ajustarExcecao;
export const trocarProfessor = (d, id, professorId) => ajustar(d, id, ex => { if (professorId) { ex.professorId = professorId; ex.aberta = false; } else delete ex.professorId; });
export const marcarContar = (d, id, contar) => ajustar(d, id, ex => { ex.contar = !!contar; });

// O que o professor vai receber, para o portal dele (só os dados dele): mês atual + 5 anteriores.
// Mês aberto: aulas dadas até hoje × valor por aula, e a previsão com as aulas dele que ainda faltam no mês.
// Mês fechado: o valor que foi lançado no fechamento e se já foi pago.
export function pagamentosDoProfessor(d, professorId, hojeISO, meses = 6) {
  const p = (d.professores || []).find(x => x.id === professorId), valorAula = Number(p?.valorAula) || 0;
  const lista = [];
  let [a, m] = hojeISO.slice(0, 7).split("-").map(Number);
  for (let i = 0; i < meses; i++) {
    const comp = `${a}-${String(m).padStart(2, "0")}`;
    const aulas = aulasDoMes(d, comp, hojeISO).filter(x => x.contou && x.professorId === professorId)
      .map(x => ({ data: x.data, horario: x.horario, programa: x.programa, alunos: x.alunos, convidados: x.convidados }));
    const desp = (d.despesas || []).filter(x => x.fechamento === comp && x.professorId === professorId);
    const fechado = mesFechado(d.despesas, comp), contadas = new Set(aulas.map(x => x.data + x.horario));
    let restantes = 0;
    if (!fechado) for (let dia = hojeISO > `${comp}-01` ? hojeISO : `${comp}-01`; dia <= ultimoDia(comp); dia = somarDias(dia, 1))
      for (const t of d.turmas || []) if (Number(t.diaSemana) === diaSemana(dia) && !contadas.has(dia + t.horario) && donoDaAula(d, t.id, dia) === professorId) restantes++;
    const total = fechado ? Math.round(desp.reduce((s, x) => s + (Number(x.valor) || 0), 0) * 100) / 100 : Math.round(aulas.length * valorAula * 100) / 100;
    lista.push({ comp, valorAula, aulas, total, fechado, pago: fechado && desp.length > 0 && desp.every(x => x.pago), restantes,
      previsto: Math.round((total + restantes * valorAula) * 100) / 100 });
    if (--m === 0) { m = 12; a--; }
  }
  return lista;
}
