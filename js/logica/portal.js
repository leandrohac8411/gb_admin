// Portal do aluno: o que o painel copia para as coleções do portal (caminho A do desenho
// docs/superpowers/specs/2026-11-25-portal-aluno-design.md). Só o que cada aluno pode ver.
import { aptidao, planoDaFaixa, ehKids, grausDoAluno, REGRAS_KIDS } from "./graduacao.js";
import { somarDias } from "./datas.js";
import { medalhasDoAluno } from "./eventos.js";
import { espelhoEventos, eventosDoAluno } from "./portal-eventos.js";
import { hojeISO as hojeAgora } from "./datas.js";
import { espelhoFinanceiro } from "./portal-financeiro.js";
import { presencasQueContam } from "./aula-livre.js";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Logo da academia (Configurações): imagem PNG/JPEG/WebP em data URL, até ~200 KB.
export const logoValida = l => (typeof l === "string" && l.length < 280000 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(l) ? l : null);
const fotoDoRosto = mini => (typeof mini === "string" && mini.length < 20000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(mini) ? mini : null);

// Pix da academia (Configurações): chave, nome de quem recebe e cidade, para o "copia e cola" do portal.
export const pixValido = p => (p && typeof p.chave === "string" && p.chave.trim() && p.chave.length <= 77 && String(p.nome || "").trim() && String(p.cidade || "").trim()
  ? { chave: p.chave.trim(), nome: String(p.nome).trim().slice(0, 60), cidade: String(p.cidade).trim().slice(0, 40) } : null);

// Login do portal: o adulto entra com o próprio e-mail; a criança, pelo e-mail do responsável (família).
export const loginDoAluno = aluno => (aluno?.categoria === "kids" ? emailValido(aluno?.responsavel?.email) : emailValido(aluno?.emailPortal)) || "";
export const podeTerAcesso = aluno => !!loginDoAluno(aluno);
export const MAX_PERFIS = 8;

// Acessos do portal por e-mail: cada login reúne os alunos ativos daquele e-mail (o adulto e as crianças
// de quem ele é o responsável). O principal é o adulto; sem adulto, o primeiro filho em ordem alfabética.
// Chaves em ordem (id), para a comparação com o que já está no banco não regravar à toa.
export function acessosPorEmail(alunos, academiaId, bloqueado = () => false) {
  const grupos = new Map();
  for (const a of alunos || []) {
    const e = loginDoAluno(a);
    if (e) grupos.set(e, [...(grupos.get(e) || []), a]);
  }
  const ordem = (x, y) => (x.categoria === "kids") - (y.categoria === "kids") || String(x.nome).localeCompare(String(y.nome), "pt-BR");
  const acessos = new Map(), excedentes = [];
  for (const [email, lista] of grupos) {
    const todos = [...lista].sort(ordem), ativos = todos.filter(a => a.status === "ativo" && !bloqueado(a));
    const dentro = ativos.slice(0, MAX_PERFIS);
    excedentes.push(...ativos.slice(MAX_PERFIS).map(a => a.nome));
    const principal = dentro[0] || todos[0];
    const perfis = Object.fromEntries([...dentro].sort((x, y) => (x.id < y.id ? -1 : 1)).map(a => [a.id, { nome: a.nome, kids: a.categoria === "kids" }]));
    acessos.set(email, { alunoId: principal.id, nome: principal.nome, ativo: dentro.length > 0, academiaId, perfis,
      kids: dentro.filter(a => a.categoria === "kids").map(a => a.id).sort() });
  }
  return { acessos, excedentes };
}

export function emailValido(texto) {
  const e = String(texto ?? "").trim().toLowerCase();
  return e.length <= 254 && EMAIL.test(e) ? e : null;
}

// Cópia do aluno: faixa, presenças (com horário e programa, para a aula continuar legível se a
// turma mudar), o próximo passo da graduação e as mensalidades dele (Pagamentos). Nada de dado de outros.
export function espelhoAluno(d, aluno, hojeISO) {
  const turmas = Object.fromEntries((d.turmas || []).map(t => [t.id, t]));
  const presencas = (d.checkins || []).filter(c => c.alunoId === aluno.id)
    .map(c => ({ data: c.data, turmaId: c.turmaId, hora: c.hora || "", horario: turmas[c.turmaId]?.horario || "", programa: turmas[c.turmaId]?.programa || "" }))
    .sort((x, y) => y.data.localeCompare(x.data) || y.hora.localeCompare(x.hora));
  return {
    nome: aluno.nome, nascimento: aluno.nascimento || null, sexo: ["M", "F"].includes(aluno.sexo) ? aluno.sexo : null,
    peso: Number.isFinite(Number(aluno.peso)) && aluno.peso != null && aluno.peso !== "" ? Number(aluno.peso) : null,
    telefone: aluno.telefone || "", plano: (d.planos || []).find(p => p.id === aluno.plano)?.nome || aluno.plano || "",
    // Foto do perfil = a miniatura do rosto cadastrado no GB Admin (só a imagem; os números do rosto não vão).
    foto: fotoDoRosto(d.rostos?.get?.(aluno.id)?.mini),
    faixa: aluno.faixa, graus: Number(aluno.graus) || 0,
    desdeFaixa: aluno.desdeFaixa || "", ultimaGraduacao: aluno.ultimaGraduacao || "",
    presencas, proximoPasso: aptidao(aluno, presencasQueContam(d), hojeISO),
    // Aulas da faixa até a próxima, pela regra da academia (Configurações): adulto, 4 graus + a troca de faixa;
    // kids (GBK), o mínimo de aulas de cada mês × os graus da faixa + a troca.
    metaFaixa: ehKids(aluno) ? (grausDoAluno(aluno) + 1) * REGRAS_KIDS.aulasPorGrau : planoDaFaixa(aluno.faixa)?.aulasFaixa ?? null,
    // Medalhas dos campeonatos registrados na página do evento (ouro, prata e bronze).
    medalhas: medalhasDoAluno(d.eventos, aluno.id).map(m => ({ ...m, categoria: m.categoria || "" })),
    // Eventos do aluno: inscrito, categoria do campeonato e acompanhantes da confraternização.
    eventos: eventosDoAluno(d, aluno, hojeISO),
    // Pagamentos: as mensalidades do próprio aluno (a pagar e pagas nos últimos 12 meses).
    financeiro: espelhoFinanceiro(d, aluno, hojeISO)
  };
}

// E-mail do cadastro (é o login do aluno no portal): vazio pode; precisa ser válido e não ser de outro aluno.
// obrigatorio: aluno novo (adulto) — o e-mail é o login dele no portal.
export function problemaNoEmail(texto, alunoId, alunos, { obrigatorio = false } = {}) {
  if (!String(texto ?? "").trim()) return obrigatorio ? "Informe o e-mail do aluno: é com ele que o aluno entra no portal." : "";
  const email = emailValido(texto);
  if (!email) return "Confira o e-mail.";
  return (alunos || []).some(a => a.id !== alunoId && a.emailPortal === email) ? "Esse e-mail já é de outro aluno." : "";
}

// O acesso leva a academia do aluno (BJJ Core): é por ele que o portal sabe onde ler.
export const espelhoAcesso = (aluno, academiaId) => ({ alunoId: aluno.id, nome: aluno.nome, ativo: aluno.status === "ativo", academiaId });

// Grade do portal: só turmas adultas e só o que a tela do aluno usa (sem dado pessoal).
export const DIAS_ESCALA_ALUNO = 28, DIAS_ESCALA_ALUNO_ANTES = 30;
export function espelhoGrade(d, hoje = hojeAgora()) {
  const profs = Object.fromEntries((d.professores || []).map(p => [p.id, p.nome]));
  // Turmas adultas em "turmas" e kids em "turmasKids": as regras só deixam o login com perfil de
  // criança usar as kids (check-in, diário e fotos das crianças).
  const turmas = {}, turmasKids = {};
  for (const t of d.turmas || []) {
    const kids = (t.categoria || "adulto") === "kids";
    if (!kids && (t.categoria || "adulto") !== "adulto") continue;
    (kids ? turmasKids : turmas)[t.id] = { diaSemana: t.diaSemana, horario: t.horario, programa: t.programa, professor: profs[t.professorId] || "", modeloAulaId: t.modeloAulaId || "", aula: t.aula || "", duracaoMin: Number(t.duracaoMin) || 60, ...(t.livre === true ? { livre: true } : {}) };
  }
  // Quem dá cada aula fora do professor da turma (substituto ou em aberto = null), do mês passado às próximas
  // 4 semanas; o portal junta as trocas do /professor por cima e mostra só o nome.
  const de = somarDias(hoje, -DIAS_ESCALA_ALUNO_ANTES), ate = somarDias(hoje, DIAS_ESCALA_ALUNO), escala = {};
  for (const x of d.aulasDadas || []) {
    if (x.data < de || x.data > ate || !(turmas[x.turmaId] || turmasKids[x.turmaId]) || (!x.aberta && !x.professorId)) continue;
    escala[x.id] = x.aberta ? null : x.professorId;
  }
  return { turmas, turmasKids, professores: profs, escala, cronograma: d.cronograma || [], ancoras: d.config?.ancoras || [], modelosAula: d.modelosAula || [],
    academia: { nome: d.config?.academia?.nome || "", logo: logoValida(d.config?.academia?.logo), endereco: d.config?.academia?.endereco || "", pix: pixValido(d.config?.pix) },
    // Próximos eventos (sem nomes nem pagamentos) e quais aceitam inscrição pelo aluno (a regra do banco confere).
    ...espelhoEventos(d, hoje) };
}

// Quem participou de cada aula adulta dos últimos DIAS_AULAS dias: id "turma_data" -> { turmaId, data, presentes }.
// Só os nomes (nada de telefone, faixa ou mensalidade), para o aluno ver a turma da aula no portal.
export const DIAS_AULAS = 30;
export function espelhoAulas(d, hojeISO) {
  const adultas = new Set((d.turmas || []).filter(t => (t.categoria || "adulto") === "adulto").map(t => t.id));
  const nomes = Object.fromEntries((d.alunos || []).map(a => [a.id, a.nome]));
  const desde = somarDias(hojeISO, -DIAS_AULAS), m = new Map();
  for (const c of d.checkins || []) {
    if (!adultas.has(c.turmaId) || c.data < desde || c.data > hojeISO || !nomes[c.alunoId]) continue;
    const id = `${c.turmaId}_${c.data}`;
    if (!m.has(id)) m.set(id, { turmaId: c.turmaId, data: c.data, presentes: [] });
    const lista = m.get(id).presentes;
    if (!lista.includes(nomes[c.alunoId])) lista.push(nomes[c.alunoId]);
  }
  for (const a of m.values()) a.presentes.sort((x, y) => x.localeCompare(y, "pt-BR"));
  return m;
}

// anterior: id -> JSON já gravado; novos: id -> objeto. Grava o que mudou e apaga o que sumiu.
export function mudancasEspelho(anterior, novos) {
  const gravar = [], apagar = [];
  for (const [id, obj] of novos) if (anterior.get(id) !== JSON.stringify(obj)) gravar.push([id, obj]);
  for (const id of anterior.keys()) if (!novos.has(id)) apagar.push(id);
  return { gravar, apagar };
}

// Endereço do portal do aluno. Publicado (Hostinger ou Vercel), é sempre aluno.bjjcore.com.br
// (na Vercel, o /aluno redireciona para lá); no computador (localhost), o /aluno local para testar.
export const PORTAL_PUBLICADO = "https://aluno.bjjcore.com.br";
export function enderecoPortal(origem) {
  const u = new URL(origem);
  return ["localhost", "127.0.0.1"].includes(u.hostname) ? `${u.origin}/aluno` : PORTAL_PUBLICADO;
}
