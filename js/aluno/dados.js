// Portal do aluno: a mesma "interface" do dados.js do Diário de Tatame, mas lendo e gravando no banco
// do GB Admin. Grade, currículo e ciclo são da academia (só leitura); faixa e graus vêm do painel.
import * as n from "./nuvem.js";
import { aulaParaGravar } from "../logica/portal-diario.js";
import { idCheckinAluno } from "../logica/portal-checkin.js";
import { criarEnviador, notaDaAula } from "../logica/feedback-aula.js";
import { hojeISO } from "./logica/datas.js";

let aluno = null; // { alunoId, presente(turmaId, data) }
export const definirAluno = a => { aluno = a; };
const daAcademia = () => Promise.reject(new Error("A grade e o currículo são da academia: quem muda é o GB Admin."));

/* ---------- Perfil: só a meta por semana é do aluno (o resto vem da academia) ---------- */
export function salvarPerfil(uid, parcial) {
  const p = {};
  if (Number.isInteger(parcial.metaSemanal)) p.metaSemanal = parcial.metaSemanal;
  return Object.keys(p).length ? n.salvarPerfilAluno(aluno.alunoId, p) : Promise.resolve();
}

/* ---------- Aulas: check-in novo grava a presença (checkinsAluno) e o diário; editar grava só o diário ---------- */
export async function salvarAula(uid, aula) {
  if (!aula.turmaId) throw new Error("Aula fora da grade ainda não entra no portal.");
  const texto = aulaParaGravar(aula);
  if (!texto) throw new Error("Anotações grandes demais.");
  if (!aula.id && aula.local?.verificado && !aluno.presente(aula.turmaId, aula.data)) {
    await n.fazerCheckin({ id: idCheckinAluno(aluno.alunoId, aula.turmaId, aula.data), alunoId: aluno.alunoId, turmaId: aula.turmaId,
      data: aula.data, hora: aula.horaCheckin || aula.horario, distancia: Math.min(100, Math.round(aula.local.distancia || 0)) });
  }
  await n.salvarDiario(aluno.alunoId, aula.turmaId, aula.data, texto);
  // A avaliação vai ao professor pelo enviador automático; para a auditoria conta quando o aluno salva com nota.
  if (notaDaAula(aula) != null) n.registrarAcao("avaliou-aula", { colecao: "aulas", id: `${aula.turmaId}_${aula.data}` });
  return `${aula.turmaId}_${aula.data}`;
}
// "Excluir" no portal apaga só as anotações: a presença é da academia.
export async function excluirAula(uid, id) {
  // Sem anotações, a avaliação também sai da soma do professor: marca antes de apagar, e o enviador
  // manda a avaliação vazia (e tenta de novo nas próximas aberturas, se falhar).
  const alunoId = aluno.alunoId;
  enviador.marcarRetirar(alunoId, id);
  await n.apagarDiario(alunoId, id);
  enviador.sincronizar(alunoId);
}

/* ---------- Feedback da aula para o professor ---------- */
// Quem manda é a escuta do diário (estado.js): a cada mudança, envia o que este aparelho ainda não mandou
// (logica/feedback-aula.js: criarEnviador). Assim vão também as aulas avaliadas antes de o feedback existir.
// Falha não atrapalha o diário: tenta na próxima. O que já foi fica guardado por aluno neste aparelho.
const chaveEnviadas = alunoId => `gb-aluno:avaliacoes:${alunoId}`;
const enviador = criarEnviador({
  enviar: (alunoId, turmaId, data, avaliacao) => n.enviarAvaliacao(alunoId, turmaId, data, avaliacao),
  ler: alunoId => { try { return JSON.parse(localStorage.getItem(chaveEnviadas(alunoId))) || {}; } catch { return {}; } },
  gravar: (alunoId, e) => { try { localStorage.setItem(chaveEnviadas(alunoId), JSON.stringify(e)); } catch { /* modo privado */ } },
  hoje: () => hojeISO(), avisar: (...x) => console.warn(...x)
});
export const enviarAvaliacoesPendentes = aulas => (aluno ? enviador.sincronizar(aluno.alunoId, aulas) : Promise.resolve());

/* ---------- Fotos: a foto da aula é a que a academia tirou ---------- */
const cacheFotos = new Map();
export async function lerFoto(uid, fotoId) {
  if (!String(fotoId || "").startsWith("aula:")) return null;
  if (cacheFotos.has(fotoId)) return cacheFotos.get(fotoId);
  const id = fotoId.slice(5), i = id.lastIndexOf("_");
  const f = await n.fotoDaAula(id.slice(0, i), id.slice(i + 1)).catch(() => null);
  cacheFotos.set(fotoId, f?.foto || null);
  return f?.foto || null;
}
export const salvarFoto = () => Promise.reject(new Error("A foto da aula vem da academia."));
export const excluirFoto = () => Promise.resolve();

/* ---------- Peso ---------- */
export const listarPesos = () => n.listarPesos(aluno.alunoId);
export const registrarPeso = (uid, peso) => n.registrarPeso(aluno.alunoId, peso);

/* ---------- Grade, currículo e ciclo: da academia ---------- */
export const chaveCurriculo = (programa, semana) => `${programa}-${semana}`;
export const salvarTurma = daAcademia, excluirTurma = daAcademia, salvarCurriculo = daAcademia, importarCurriculo = daAcademia, adicionarAncora = daAcademia;

/* ---------- Eventos: o aluno pede para entrar ou sair; a academia (painel) confirma ---------- */
export const avisarPagamento = mensalidadeId => n.avisarPagamento({ alunoId: aluno.alunoId, mensalidadeId: String(mensalidadeId) });
export const pedirInscricao = (eventoId, quer, acompanhantes = 0) =>
  n.pedirInscricao({ alunoId: aluno.alunoId, eventoId, quer: !!quer, acompanhantes: Math.max(0, Math.min(10, Math.floor(Number(acompanhantes) || 0))) });
