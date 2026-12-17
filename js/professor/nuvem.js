// Portal do professor: tudo o que o /professor lê e grava no Firebase do GB Admin (regras em firestore.rules).
// Lê só os espelhos (portalEquipe/atual e portalProfessor/{id}) e grava pedidos que o painel junta.
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  doc, getDoc, getDocs, setDoc, addDoc, deleteDoc, onSnapshot, collection, query, where, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { auth, db, configurado } from "./firebase.js";
import { caminho } from "../logica/academia.js";
import { criarRegistro } from "../nuvem/auditoria-base.js";
import { rostoNuvem } from "../logica/validar-nuvem.js";
import { fotoAulaNuvem, idFotoAula } from "../logica/foto-aula.js";
import { comVolta } from "../logica/conta-acao.js";
import { emailConfirmacao, emailNovaSenha } from "../logica/email-proprio.js";
// E-mails do login: o BJJ Core manda com o visual dele; o do Firebase fica de reserva.
const voltaAqui = () => location.origin + location.pathname;

export { configurado };
const limpo = e => String(e || "").trim().toLowerCase();
const idAula = (turmaId, data) => `${turmaId}_${data}`;
const invalido = () => Promise.reject(new Error("dado inválido"));
const lista = s => s.docs.map(d => ({ id: d.id, ...d.data() }));

/* ---------- Login (igual ao do aluno) ---------- */
export const entrar = (email, senha) => signInWithEmailAndPassword(auth, limpo(email), senha);
export async function criarConta(email, senha) {
  const c = await createUserWithEmailAndPassword(auth, limpo(email), senha);
  await emailConfirmacao(c.user, () => comVolta(c2 => sendEmailVerification(c.user, c2), voltaAqui()), voltaAqui());
  return c.user;
}
export const reenviarVerificacao = () => emailConfirmacao(auth.currentUser, () => comVolta(c => sendEmailVerification(auth.currentUser, c), voltaAqui()), voltaAqui());
export async function conferirVerificacao() {
  await auth.currentUser.reload();
  await auth.currentUser.getIdToken(true);
  return auth.currentUser.emailVerified;
}
export const esqueciSenha = email => emailNovaSenha(email, () => comVolta(c => sendPasswordResetEmail(auth, limpo(email), c), voltaAqui()), voltaAqui());
export const sair = () => signOut(auth);
export const aoMudarUsuario = cb => onAuthStateChanged(auth, cb);
export const usuarioAtual = () => auth.currentUser;

/* ---------- O que vem do GB Admin ---------- */
export async function lerAcesso(email) {
  const s = await getDoc(doc(db, "acessosEquipe", limpo(email)));
  return s.exists() ? s.data() : null;
}
export async function lerAcademia(id) {
  const s = await getDoc(doc(db, "academias", id));
  return s.exists() ? { id: s.id, ...s.data() } : null;
}
export const ouvirEquipe = (cb, erro) => onSnapshot(doc(db, ...caminho("portalEquipe"), "atual"), s => cb(s.exists() ? s.data() : null), erro);
export const ouvirMeuEspelho = (professorId, cb, erro) => onSnapshot(doc(db, ...caminho("portalProfessor"), professorId), s => cb(s.exists() ? s.data() : null), erro);
export const ouvirTrocas = (cb, erro) => onSnapshot(collection(db, ...caminho("trocasAula")), s => cb(lista(s)), erro);
export const ouvirAssuntos = (deISO, cb, erro) =>
  onSnapshot(query(collection(db, ...caminho("assuntosAula")), where("data", ">=", deISO)), s => cb(lista(s)), erro);
export const ouvirMinhasPresencas = (professorId, cb, erro) =>
  onSnapshot(query(collection(db, ...caminho("presencasProfessor")), where("professorId", "==", professorId)), s => cb(lista(s)), erro);

// Eventos que ele cadastrou e o painel ainda não juntou (aparecem como "enviado").
export const ouvirMeusEventos = (professorId, cb, erro) =>
  onSnapshot(query(collection(db, ...caminho("eventosProfessor")), where("professorId", "==", professorId)), s => cb(lista(s)), erro);
export const cancelarEvento = id => deleteDoc(doc(db, ...caminho("eventosProfessor"), id));
export const enviarEvento = ({ professorId, titulo, tipo, publico, data, hora, local, vagas, descricao }) => registrando(
  addDoc(collection(db, ...caminho("eventosProfessor")), { professorId, titulo, tipo, publico, data, hora, local, vagas, descricao, criadoEm: serverTimestamp() }), "evento", { colecao: "eventosProfessor", rotulo: titulo });

// "Vou participar" de um evento (ou "não vou mais"): um pedido por evento, que o painel junta.
export const participarEvento = (professorId, eventoId, quer) =>
  setDoc(doc(db, ...caminho("participacaoProfessor"), `${professorId}_${eventoId}`), { professorId, eventoId, quer: !!quer, criadoEm: serverTimestamp() });
export const ouvirMinhasParticipacoes = (professorId, cb, erro) =>
  onSnapshot(query(collection(db, ...caminho("participacaoProfessor")), where("professorId", "==", professorId)), s => cb(lista(s)), erro);

/* ---------- Auditoria (o dono vê quem entrou e o que fez) ---------- */
const registrarAuditoria = criarRegistro(db, auth, "professor");
let quem = {};
export const definirQuem = q => { quem = q || {}; };
export const registrarEntrada = () => registrarAuditoria({ ...quem, tipo: "entrou" });
// Registra depois que a gravação deu certo, sem mudar o que a função devolve.
const registrando = (promessa, acao, alvo) => Promise.resolve(promessa).then(r => { registrarAuditoria({ ...quem, tipo: "acao", acao, ...(alvo ? { alvo } : {}) }); return r; });

/* ---------- Pedidos do professor (o painel junta) ---------- */
// Troca vale na hora: para = outro professor habilitado, ou null (deixa em aberto); pegar = de: eu, para: eu.
export const gravarTroca = ({ turmaId, data, de, para }) => registrando(
  setDoc(doc(db, ...caminho("trocasAula"), idAula(turmaId, data)), { turmaId, data, de, para: para || null, em: serverTimestamp() }), "troca", { colecao: "aulas", id: idAula(turmaId, data) });
// Um documento por aula com o assunto extra e o plano do dia (tema + técnicas no lugar da grade GB).
// Grava o documento inteiro: quem chama manda também a parte que não mudou. Tudo vazio = apaga.
export function gravarAssunto({ turmaId, data, professorId, texto = "", tema = "", tecnicas = [] }) {
  const t = String(texto || "").trim().slice(0, 200), tm = String(tema || "").trim().slice(0, 120);
  const tecs = (tecnicas || []).map(x => String(x || "").trim().slice(0, 120)).filter(Boolean).slice(0, 10);
  const ref = doc(db, ...caminho("assuntosAula"), idAula(turmaId, data));
  if (!t && !tm && !tecs.length) return deleteDoc(ref);
  return setDoc(ref, { turmaId, data, professorId, texto: t, ...(tm ? { tema: tm } : {}), ...(tecs.length ? { tecnicas: tecs } : {}) });
}
export const enviarPresenca = ({ turmaId, data, professorId, alunoIds, convidados }) => registrando(
  setDoc(doc(db, ...caminho("presencasProfessor"), idAula(turmaId, data)), {
    turmaId, data, professorId, alunoIds: [...new Set(alunoIds || [])].slice(0, 80), convidados: (convidados || []).slice(0, 20), criadoEm: serverTimestamp()
  }), "chamada", { colecao: "aulas", id: idAula(turmaId, data) });

/* ---------- Foto da aula e rostos (os mesmos do painel) ---------- */
// Avaliação com estrelas (adulto semanal, kids mensal): grava a dele e ouve as dele.
export const salvarAvaliacao = v => registrando(
  setDoc(doc(db, ...caminho("avaliacoesProfessor"), `${v.alunoId}_${v.periodo}_${v.professorId}`), {
    alunoId: v.alunoId, professorId: v.professorId, professorNome: v.professorNome || "", tipo: v.tipo, periodo: v.periodo,
    posicoes: v.posicoes || {}, comportamento: v.comportamento || {}, comentario: v.comentario || "", comentarioComportamento: v.comentarioComportamento || "",
    criadoEm: serverTimestamp() }), "avaliacao", { colecao: "alunos", id: v.alunoId });
export const ouvirMinhasAvaliacoes = (professorId, cb, erro) =>
  onSnapshot(query(collection(db, ...caminho("avaliacoesProfessor")), where("professorId", "==", professorId)), s => cb(lista(s)), erro);
// Check-ins que os alunos fizeram pelo celular nesta aula (o painel junta depois; aqui só para a chamada).
export const ouvirCheckinsDaAula = (turmaId, data, cb, erro) =>
  onSnapshot(query(collection(db, ...caminho("checkinsAluno")), where("turmaId", "==", turmaId), where("data", "==", data)),
    s => cb([...new Set(lista(s).map(c => c.alunoId).filter(Boolean))]), erro);
export async function fotoDaAula(turmaId, data) {
  const s = await getDoc(doc(db, ...caminho("fotos"), idAula(turmaId, data)));
  return s.exists() ? s.data() : null;
}
export function salvarFotoAula(dados) {
  const f = fotoAulaNuvem(dados);
  if (!f) return invalido();
  return registrando(setDoc(doc(db, ...caminho("fotos"), idFotoAula(f.turmaId, f.data)), { ...f, atualizadoEm: serverTimestamp() }), "foto-aula", { colecao: "aulas", id: idFotoAula(f.turmaId, f.data) });
}
// Miniatura do rosto dele (a foto cadastrada em Professores), para o Perfil.
export async function minhaFoto(professorId) {
  const s = await getDoc(doc(db, ...caminho("rostos"), professorId));
  return s.exists() ? s.data().mini || null : null;
}
export async function lerRostos() {
  const s = await getDocs(collection(db, ...caminho("rostos")));
  return new Map(s.docs.map(d => {
    const r = d.data();
    return [d.id, { descritores: ["d0", "d1", "d2"].map(k => r[k]).filter(Array.isArray), mini: r.mini || null, consentimento: r.consentimento }];
  }));
}
export function salvarRosto(id, dados) {
  const r = rostoNuvem(dados);
  if (!r || typeof id !== "string" || !id) return invalido();
  return setDoc(doc(db, ...caminho("rostos"), id), { ...r, atualizadoEm: serverTimestamp() });
}
