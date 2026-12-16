// Rotina da recepção (tarefas do dia, da semana e do mês com contador "x de y")
// e linha do tempo (o que aconteceu na academia), tudo tirado dos próprios dados.
import { diaSemana, diasEntre, segundaDaSemana, somarDias } from "./datas.js";
import { nomeFaixa } from "../ui/faixa.js";
import { presencasQueContam } from "./aula-livre.js";
import { aulasDoPeriodo } from "./escala.js";
import { notasDoMes, resumoDasNotas } from "./notas-fiscais.js";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const mesTexto = comp => MESES[Number(comp.slice(5, 7)) - 1] || comp;

export function rotina(dados, hojeISO) {
  const ativos = dados.alunos.filter(a => a.status === "ativo");
  const seg = segundaDaSemana(hojeISO), comp = hojeISO.slice(0, 7);
  const comCheckin = new Set(dados.checkins.filter(c => c.data >= seg && c.data <= hojeISO).map(c => `${c.data}|${c.turmaId}`));

  // Hoje: cada aula do dia precisa ter a presença lançada.
  const aulasHoje = dados.turmas.filter(t => t.diaSemana === diaSemana(hojeISO));

  // Semana: aulas que já aconteceram de segunda até ontem (as de hoje ficam na tarefa de cima).
  const aulasSemana = [];
  for (let dia = seg; dia < hojeISO; dia = somarDias(dia, 1))
    for (const t of dados.turmas) if (t.diaSemana === diaSemana(dia)) aulasSemana.push(`${dia}|${t.id}`);

  // Semana: quem está há 14 dias ou mais sem treinar; conta como feito quem ganhou uma anotação nesta semana.
  const ultimo = {};
  for (const c of presencasQueContam(dados)) if (c.data <= hojeISO && (!ultimo[c.alunoId] || c.data > ultimo[c.alunoId])) ultimo[c.alunoId] = c.data;
  const sumidos = ativos.filter(a => diasEntre(ultimo[a.id] || a.desde, hojeISO) >= 14);
  const contatados = new Set((dados.acompanhamentos || []).filter(x => x.data >= seg && x.data <= hojeISO).map(x => x.alunoId));

  // Mês: comportamento dos kids (respeito, disciplina...) avaliado uma vez por mês.
  const kids = ativos.filter(a => a.categoria === "kids");
  const avaliados = new Set((dados.avaliacoes || []).filter(v => v.mes === comp).map(v => v.alunoId));

  return [
    { id: "presencas", quando: "Hoje", titulo: "Registre as presenças das aulas", rota: "checkins", icone: "checkins",
      feitas: aulasHoje.filter(t => comCheckin.has(`${hojeISO}|${t.id}`)).length, total: aulasHoje.length, semNada: "Sem aulas hoje" },
    { id: "semana", quando: "Esta semana", titulo: "Confira as presenças da semana", rota: "checkins", icone: "agenda",
      feitas: aulasSemana.filter(k => comCheckin.has(k)).length, total: aulasSemana.length, semNada: "A semana começou hoje" },
    { id: "sumidos", quando: "Esta semana", titulo: "Fale com quem sumiu (14+ dias sem treinar)", rota: "acompanhamentos", icone: "alerta",
      feitas: sumidos.filter(a => contatados.has(a.id)).length, total: sumidos.length, semNada: "Ninguém sumido" },
    { id: "avaliacoes", quando: "Este mês", titulo: "Avalie o comportamento dos kids", rota: "alunos", icone: "alunos",
      feitas: kids.filter(a => avaliados.has(a.id)).length, total: kids.length, semNada: "Nenhum kid ativo" }
  ].map(t => ({ ...t, vazio: t.total === 0, ok: t.total > 0 && t.feitas >= t.total }));
}

// Início › Organize sua rotina: só o que pede atenção agora, do mais urgente ao menos. Cada item leva à tela certa;
// o que está em dia não aparece. agoraHHMM: aula que ainda não começou não cobra presença.
// Aptos a graduar e mensalidades atrasadas ficam no cartão "Atenção" (não repete aqui).
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const hora = h => String(h || "").replace(":", "h");
const DIAS_NOME = ["no domingo", "na segunda", "na terça", "na quarta", "na quinta", "na sexta", "no sábado"];
const quandoDia = (data, hojeISO) => data === hojeISO ? "hoje" : data === somarDias(hojeISO, 1) ? "amanhã" : DIAS_NOME[diaSemana(data)];
const PARADO_DIAS = 3;

export function fiqueDeOlho(dados, hojeISO, agoraHHMM = "23:59") {
  const d = { alunos: [], turmas: [], checkins: [], mensalidades: [], prospects: [], contratos: [], acompanhamentos: [], aulasDadas: [], ...dados };
  const ativos = d.alunos.filter(a => a.status === "ativo"), seg = segundaDaSemana(hojeISO), itens = [];
  const add = (id, n, quando, titulo, rota, icone, detalhe = "") => { if (n > 0) itens.push({ id, n, quando, titulo, rota, icone, detalhe }); };
  const comCheckin = new Set(d.checkins.filter(c => c.data >= seg && c.data <= hojeISO).map(c => `${c.data}|${c.turmaId}`));

  const hojeSem = d.turmas.filter(t => Number(t.diaSemana) === diaSemana(hojeISO) && String(t.horario) <= agoraHHMM && !comCheckin.has(`${hojeISO}|${t.id}`));
  add("presencas", hojeSem.length, "Hoje", `${plural(hojeSem.length, "aula", "aulas")} de hoje sem presença lançada`, "checkins", "checkins");
  let semana = 0;
  for (let dia = seg; dia < hojeISO; dia = somarDias(dia, 1)) for (const t of d.turmas) if (Number(t.diaSemana) === diaSemana(dia) && !comCheckin.has(`${dia}|${t.id}`)) semana++;
  add("semana", semana, "Esta semana", `${plural(semana, "aula", "aulas")} da semana sem presença`, "checkins", "agenda");

  const amanha = somarDias(hojeISO, 1), turmas = new Map(d.turmas.map(t => [t.id, t]));
  const exps = d.prospects.filter(p => p.etapa === "experimental" && [hojeISO, amanha].includes(p.experimental?.data))
    .sort((x, y) => x.experimental.data.localeCompare(y.experimental.data));
  if (exps.length === 1) {
    const p = exps[0], t = turmas.get(p.experimental.turmaId);
    add("experimental", 1, p.experimental.data === hojeISO ? "Hoje" : "Amanhã", `Aula experimental: ${p.nome}${t ? `, às ${hora(t.horario)}` : ""}`, "prospects", "kimono");
  } else add("experimental", exps.length, "Hoje e amanhã", `${exps.length} aulas experimentais`, "prospects", "kimono");

  const parados = d.prospects.filter(p => ["novo", "contato"].includes(p.etapa) && p.criadoEm && diasEntre(p.criadoEm, hojeISO) >= PARADO_DIAS);
  add("prospects", parados.length, "Esta semana", `${plural(parados.length, "prospect esperando", "prospects esperando")} retorno`, "prospects", "prospects");

  const ultimo = {};
  for (const c of presencasQueContam(d)) if (c.data <= hojeISO && (!ultimo[c.alunoId] || c.data > ultimo[c.alunoId])) ultimo[c.alunoId] = c.data;
  const contatados = new Set(d.acompanhamentos.filter(x => x.data >= seg && x.data <= hojeISO).map(x => x.alunoId));
  const sumidos = ativos.filter(a => !contatados.has(a.id) && diasEntre(ultimo[a.id] || a.desde || hojeISO, hojeISO) >= 14);
  add("sumidos", sumidos.length, "Esta semana", `${plural(sumidos.length, "aluno sumido", "alunos sumidos")} há 14+ dias`, "acompanhamentos", "alerta");

  const proximos = new Map();
  for (let i = 0; i < 7; i++) proximos.set(somarDias(hojeISO, i).slice(5), somarDias(hojeISO, i));
  const nivers = ativos.filter(a => /^\d{4}-\d{2}-\d{2}$/.test(a.nascimento || "") && proximos.has(a.nascimento.slice(5)))
    .map(a => ({ a, data: proximos.get(a.nascimento.slice(5)) })).sort((x, y) => x.data.localeCompare(y.data));
  if (nivers.length === 1) add("aniversarios", 1, "Esta semana", `Aniversário: ${nivers[0].a.nome}, ${quandoDia(nivers[0].data, hojeISO)}`, "alunos", "presente");
  else add("aniversarios", nivers.length, "Esta semana", `${nivers.length} aniversariantes`, "alunos", "presente", nivers.slice(0, 3).map(x => x.a.nome.split(" ")[0]).join(", "));

  const semProf = aulasDoPeriodo(d, hojeISO, somarDias(hojeISO, 6)).filter(x => !x.professorId);
  add("semProfessor", semProf.length, "Próximos 7 dias", `${plural(semProf.length, "aula", "aulas")} sem professor na escala`, "escala", "professores");

  const contratos = d.contratos.filter(c => c.status === "pendente");
  add("contratos", contratos.length, "Pendente", `${plural(contratos.length, "contrato esperando", "contratos esperando")} assinatura`, "contratos", "contratos");

  const notas = resumoDasNotas(notasDoMes(d, hojeISO.slice(0, 7))).aEmitir;
  add("notas", notas, "Este mês", `${plural(notas, "nota fiscal", "notas fiscais")} a emitir`, "financeiro", "documentos");

  if (d.rostos instanceof Map) {
    const semRosto = ativos.filter(a => !d.rostos.get(a.id)?.descritores?.length).length;
    add("semRosto", semRosto, "Cadastro", `${plural(semRosto, "aluno", "alunos")} sem foto do rosto`, "alunos", "camera");
  }
  return itens;
}

export const TIPOS_TEMPO = { checkin: "Check-ins", pagamento: "Pagamentos", graduacao: "Graduações", matricula: "Matrículas", outros: "Outros" };

export function linhaDoTempo(dados, hojeISO, { tipo = "", dias = 14 } = {}) {
  const alunos = Object.fromEntries(dados.alunos.map(a => [a.id, a]));
  const turmas = Object.fromEntries(dados.turmas.map(t => [t.id, t]));
  const desde = somarDias(hojeISO, -dias), dentro = d => d && d > desde && d <= hojeISO;
  const nome = id => alunos[id]?.nome || "Aluno removido", itens = [];
  const add = (t, data, hora, titulo, detalhe, rota) => { if ((!tipo || tipo === t) && dentro(data)) itens.push({ tipo: t, data, hora: hora || "", titulo, detalhe, rota }); };

  for (const c of dados.checkins) {
    const t = turmas[c.turmaId];
    add("checkin", c.data, c.hora, `${nome(c.alunoId)} fez check-in`, t ? (t.categoria === "kids" ? "Kids" : t.programa) + ` · ${t.horario.replace(":", "h")}` : "aula removida", `aluno/${c.alunoId}`);
  }
  for (const m of dados.mensalidades) if (m.pagoEm)
    add("pagamento", m.pagoEm, "", `${alunos[m.alunoId]?.nome || m.alunoNome || "Aluno removido"} pagou a mensalidade`, `${mesTexto(m.competencia)} · R$ ${Number(m.valor).toFixed(2).replace(".", ",")}`, "financeiro");
  for (const g of dados.graduacoes)
    add("graduacao", g.data, "", `${nome(g.alunoId)} graduou`, g.graus ? `Faixa ${nomeFaixa(g.faixa).toLowerCase()} · ${g.graus}º grau` : `Nova faixa: ${nomeFaixa(g.faixa).toLowerCase()}`, `aluno/${g.alunoId}`);
  for (const a of dados.alunos)
    add("matricula", a.desde, "", `${a.nome} se matriculou`, a.categoria === "kids" ? "Turma Kids" : "Turma de Adultos", `aluno/${a.id}`);
  for (const x of dados.despesas || [])
    if (x.pago) add("outros", x.data, "", `Despesa paga: ${x.descricao}`, `${x.categoria} · R$ ${Number(x.valor).toFixed(2).replace(".", ",")}`, "financeiro");
  for (const p of dados.prospects || [])
    add("outros", p.criadoEm, "", `Novo interessado: ${p.nome}`, `${p.origem} · ${p.interesse}`, "prospects");
  for (const x of dados.acompanhamentos || [])
    add("outros", x.data, "", `Anotação sobre ${nome(x.alunoId)}`, `${x.tipo} · ${x.texto}`, `aluno/${x.alunoId}`);

  // Mais recente primeiro; no mesmo dia, o que tem horário vem pela hora.
  return itens.sort((a, b) => b.data.localeCompare(a.data) || b.hora.localeCompare(a.hora));
}
