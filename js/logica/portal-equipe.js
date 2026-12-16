// Portal do professor, lado do painel: o que vai para o espelho (acessosEquipe, portalEquipe, portalProfessor)
// e a junção dos pedidos que os professores gravam (trocasAula, presencasProfessor).
// O professor nunca lê os dados da academia: só estes espelhos, sem valor, plano, contato ou documento.
import { posicoesDa } from "./avaliacao-professor.js";
import { emailValido, logoValida } from "./portal.js";
import { aptidao } from "./graduacao.js";
import { diaSemana, somarDias, diasEntre } from "./datas.js";
import { donoDaAula, definirProfessorDaAula } from "./escala.js";
import { nomesRecentes, registrarConvidados, prospectsDeConvidados } from "./convidados.js";
import { experimentaisDaEquipe } from "./experimental.js";
import { pagamentosDoProfessor } from "./fechamento.js";
import { medalhasDoAluno } from "./eventos.js";
import { feedbackDoProfessor } from "./feedback-aula.js";
import { presencasQueContam } from "./aula-livre.js";
import { professorDandoAula } from "./professor-aluno.js";

export const DIAS_SUMIDO = 14, DIAS_AGENDA = 28, DIAS_ESCALA_ANTES = 90, DIAS_PRESENCAS = 90, DIAS_TROCAS = 60;

export const podeTerAcessoProfessor = p => !!emailValido(p?.email);
export const espelhoAcessoProfessor = (p, academiaId) => ({ professorId: p.id, nome: p.nome, ativo: true, academiaId });

export function espelhoEquipe(d, hojeISO) {
  const professores = Object.fromEntries((d.professores || []).map(p => [p.id, { nome: p.nome, programas: Array.isArray(p.programas) ? [...p.programas] : [] }]));
  const turmas = Object.fromEntries((d.turmas || []).map(t => [t.id, { diaSemana: t.diaSemana, horario: t.horario, programa: t.programa,
    categoria: t.categoria || "adulto", professorId: t.professorId || null, aula: t.aula || "", duracaoMin: Number(t.duracaoMin) || 60,
    ...(t.livre === true ? { livre: true } : {}) }]));
  const de = somarDias(hojeISO, -DIAS_ESCALA_ANTES), ate = somarDias(hojeISO, DIAS_AGENDA), escala = {};
  for (const x of d.aulasDadas || []) {
    if (x.data < de || x.data > ate || (!x.aberta && !x.professorId)) continue;
    escala[x.id] = x.aberta ? null : x.professorId;
  }
  return { professores, turmas, escala, cronograma: d.cronograma || [], ancoras: d.config?.ancoras || [],
    academia: { nome: d.config?.academia?.nome || "", logo: logoValida(d.config?.academia?.logo) },
    convidados: nomesRecentes(d.convidados, hojeISO), experimentais: experimentaisDaEquipe(d, hojeISO), eventos: eventosDaEquipe(d, hojeISO),
    posicoes: { adulto: posicoesDa(d.config, "adulto"), kids: posicoesDa(d.config, "kids") } };
}

// Próximos eventos da academia para os professores: sem a lista de quem se inscreveu (só quantos).
export const TIPOS_EVENTO = ["Graduação", "Seminário", "Campeonato", "Confraternização"], PUBLICOS_EVENTO = ["todos", "adulto", "kids"];
function eventosDaEquipe(d, hojeISO) {
  return (d.eventos || []).filter(ev => ev.data >= hojeISO).sort((x, y) => (x.data + x.hora).localeCompare(y.data + y.hora)).slice(0, 30)
    .map(ev => ({ id: ev.id, titulo: ev.titulo || "", tipo: ev.tipo || "", publico: ev.publico || "todos", data: ev.data, hora: ev.hora || "", local: ev.local || "",
      descricao: ev.descricao || "", vagas: Number(ev.vagas) || 0, ocupadas: (ev.inscritos || []).length, criadoPor: ev.criadoPor || null,
      professores: Array.isArray(ev.professores) ? [...ev.professores] : [] }));
}

// "Vou participar" do professor: entra (ou sai) da lista de professores do evento, que não ocupa vaga de aluno.
// Só até o dia do evento. Todo pedido lido é apagado; ele vê o resultado pelo espelho da equipe.
export function juntarParticipacaoProfessor(d, pedidos, hojeISO) {
  let mudou = false;
  const profs = new Set((d.professores || []).map(p => p.id)), evs = new Map((d.eventos || []).map(e => [e.id, e]));
  for (const p of pedidos || []) {
    const ev = evs.get(p.eventoId);
    if (!ev || !profs.has(p.professorId) || ev.data < hojeISO || typeof p.quer !== "boolean") continue;
    const lista = Array.isArray(ev.professores) ? ev.professores : [], dentro = lista.includes(p.professorId);
    if (p.quer && !dentro) { ev.professores = [...lista, p.professorId]; mudou = true; }
    if (!p.quer && dentro) { ev.professores = lista.filter(id => id !== p.professorId); mudou = true; }
  }
  return { mudou, apagar: (pedidos || []).map(p => p.id) };
}

// Evento que o professor cadastrou pelo portal: entra direto nos eventos da academia (a recepção pode editar ou excluir).
export function juntarEventosProfessor(d, pedidos, novoId) {
  let mudou = false;
  d.eventos ||= [];
  const profs = new Set((d.professores || []).map(p => p.id));
  for (const p of pedidos || []) {
    const titulo = String(p.titulo || "").trim().slice(0, 80), vagas = Number(p.vagas);
    if (!profs.has(p.professorId) || titulo.length < 3 || !/^\d{4}-\d{2}-\d{2}$/.test(p.data || "") || !/^\d{2}:\d{2}$/.test(p.hora || "")
      || !TIPOS_EVENTO.includes(p.tipo) || !PUBLICOS_EVENTO.includes(p.publico) || !Number.isInteger(vagas) || vagas < 1 || vagas > 1000) continue;
    d.eventos.push({ id: novoId("ev"), titulo, tipo: p.tipo, publico: p.publico, data: p.data, hora: p.hora, local: String(p.local || "").trim().slice(0, 80),
      vagas, descricao: String(p.descricao || "").trim().slice(0, 300), pago: false, lotes: [], inscritos: [], criadoPor: p.professorId });
    mudou = true;
  }
  return { mudou, apagar: (pedidos || []).map(p => p.id) };
}

export function etiquetasDoAluno(aluno, checkins, hojeISO) {
  const meus = (checkins || []).filter(c => c.alunoId === aluno.id && c.data < hojeISO);
  const r = [];
  if (!meus.length) r.push("primeira");
  if (aptidao(aluno, checkins || [], hojeISO)?.tipo) r.push("graduar");
  if (meus.length) {
    const ultimo = meus.reduce((m, c) => (c.data > m ? c.data : m), "");
    if (diasEntre(ultimo, hojeISO) > DIAS_SUMIDO) r.push("sumido");
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(aluno.nascimento || "")) {
    for (let i = 0; i < 7; i++) if (somarDias(hojeISO, i).slice(5) === aluno.nascimento.slice(5)) { r.push("aniversario"); break; }
  }
  return r;
}

// Categorias que o professor dá: pelos programas e pelas turmas em que ele é o professor fixo.
function categoriasDo(d, p) {
  const c = new Set();
  for (const prog of p.programas || []) c.add(prog === "Kids" ? "kids" : "adulto");
  for (const t of d.turmas || []) if (t.professorId === p.id) c.add(t.categoria || "adulto");
  return c;
}

export function espelhoProfessor(d, p, hojeISO) {
  const cats = categoriasDo(d, p), checkins = d.checkins || [], contam = presencasQueContam(d);
  const alunos = {};
  for (const a of d.alunos || []) {
    if (a.status !== "ativo" || !cats.has(a.categoria || "adulto")) continue;
    alunos[a.id] = { nome: a.nome, faixa: a.faixa || "branca", graus: Number(a.graus) || 0, categoria: a.categoria || "adulto", status: a.status,
      autorizaImagem: a.autorizaImagem === true, etiquetas: etiquetasDoAluno(a, contam, hojeISO) };
  }
  const turmas = new Set((d.turmas || []).filter(t => cats.has(t.categoria || "adulto")).map(t => t.id));
  const desde = somarDias(hojeISO, -DIAS_PRESENCAS), presencas = {};
  for (const c of checkins) {
    if (!turmas.has(c.turmaId) || c.data < desde || c.data > hojeISO || !alunos[c.alunoId]) continue;
    const id = `${c.turmaId}_${c.data}`;
    (presencas[id] ||= []).includes(c.alunoId) || presencas[id].push(c.alunoId);
  }
  // Quanto ele vai receber (só dele): Financeiro › Professores visto pelo lado do professor.
  // Perfil dele (como o do aluno): faixa, dados pessoais do cadastro e as medalhas da ficha de aluno, se ele treina.
  const perfil = { faixa: p.faixa || "preta", graus: Number(p.graus) || 0, faixaDesde: p.faixaDesde || "", nascimento: p.nascimento || "", sexo: p.sexo || "",
    peso: Number(p.peso) || null, telefone: p.telefone || "", medalhas: p.alunoId ? medalhasDoAluno(d.eventos, p.alunoId).map(m => ({ ...m, categoria: m.categoria || "" })) : [] };
  // Feedback das aulas que ele deu: só os totais (sem quem respondeu), a partir de 3 avaliações.
  return { alunos, presencas, pagamentos: pagamentosDoProfessor(d, p.id, hojeISO), perfil, feedback: feedbackDoProfessor(d, p.id, hojeISO) };
}

const turmaDoDia = (d, turmaId, data) => { const t = (d.turmas || []).find(x => x.id === turmaId); return t && Number(t.diaSemana) === diaSemana(data) ? t : null; };

export function juntarTrocas(d, trocas, hojeISO) {
  const limite = somarDias(hojeISO, -DIAS_TROCAS), apagar = [];
  let mudou = false;
  for (const x of trocas || []) {
    if (x.data < limite) { apagar.push(x.id); continue; }
    if (!turmaDoDia(d, x.turmaId, x.data)) continue;
    const id = `${x.turmaId}_${x.data}`, para = x.para || null;
    if (donoDaAula(d, x.turmaId, x.data) === para) continue;
    const ex = definirProfessorDaAula(d, id, para);
    if ((d.aulasDadas || []).includes(ex)) { ex.trocadoEm = x.em ?? null; ex.trocadoPor = x.de || ""; }
    mudou = true;
  }
  return { mudou, apagar };
}

export function juntarPresencasProfessor(d, pedidos, novoId, hojeISO) {
  let mudou = false;
  d.checkins ||= [];
  const existe = new Set((d.alunos || []).map(a => a.id));
  for (const p of pedidos || []) {
    const t = (d.turmas || []).find(x => x.id === p.turmaId);
    if (!t) continue;
    for (const alunoId of p.alunoIds || []) {
      if (!existe.has(alunoId) || d.checkins.some(c => c.alunoId === alunoId && c.turmaId === t.id && c.data === p.data)) continue;
      if (professorDandoAula(d, alunoId, t.id, p.data)) continue; // quem deu a aula não treinou nela
      d.checkins.push({ id: novoId("c"), alunoId, turmaId: t.id, data: p.data, hora: t.horario, origem: "professor" });
      mudou = true;
    }
    if (registrarConvidados(d, { turmaId: t.id, data: p.data, professorId: p.professorId, convidados: p.convidados }, novoId)) mudou = true;
  }
  const novos = prospectsDeConvidados(d, hojeISO, novoId);
  if (novos.length) { (d.prospects ||= []).push(...novos); mudou = true; }
  return { mudou, apagar: (pedidos || []).map(p => p.id) };
}
