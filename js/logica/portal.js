// Portal do aluno: o que o painel copia para as coleções do portal (caminho A do desenho
// docs/superpowers/specs/2026-11-25-portal-aluno-design.md). Só o que cada aluno pode ver.
import { aptidao, planoDaFaixa } from "./graduacao.js";
import { somarDias } from "./datas.js";
import { medalhasDoAluno } from "./eventos.js";
import { espelhoEventos, eventosDoAluno } from "./portal-eventos.js";
import { hojeISO as hojeAgora } from "./datas.js";
import { espelhoFinanceiro } from "./portal-financeiro.js";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Logo da academia (Configurações): imagem PNG/JPEG/WebP em data URL, até ~200 KB.
export const logoValida = l => (typeof l === "string" && l.length < 280000 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(l) ? l : null);
const fotoDoRosto = mini => (typeof mini === "string" && mini.length < 20000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(mini) ? mini : null);

// Kids fica para depois: só adulto pode ter acesso ao portal.
// Pix da academia (Configurações): chave, nome de quem recebe e cidade, para o "copia e cola" do portal.
export const pixValido = p => (p && typeof p.chave === "string" && p.chave.trim() && p.chave.length <= 77 && String(p.nome || "").trim() && String(p.cidade || "").trim()
  ? { chave: p.chave.trim(), nome: String(p.nome).trim().slice(0, 60), cidade: String(p.cidade).trim().slice(0, 40) } : null);

export const podeTerAcesso = aluno => (aluno?.categoria || "adulto") === "adulto";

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
    presencas, proximoPasso: aptidao(aluno, d.checkins || [], hojeISO),
    // Aulas da faixa até a próxima, pela regra da academia (Configurações): 4 graus + a troca de faixa.
    metaFaixa: planoDaFaixa(aluno.faixa)?.aulasFaixa ?? null,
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
export function espelhoGrade(d, hoje = hojeAgora()) {
  const profs = Object.fromEntries((d.professores || []).map(p => [p.id, p.nome]));
  const turmas = {};
  for (const t of d.turmas || []) {
    if ((t.categoria || "adulto") !== "adulto") continue;
    turmas[t.id] = { diaSemana: t.diaSemana, horario: t.horario, programa: t.programa, professor: profs[t.professorId] || "", modeloAulaId: t.modeloAulaId || "", aula: t.aula || "", duracaoMin: Number(t.duracaoMin) || 60 };
  }
  return { turmas, cronograma: d.cronograma || [], ancoras: d.config?.ancoras || [], modelosAula: d.modelosAula || [],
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
