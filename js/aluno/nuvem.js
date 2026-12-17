// Portal do aluno: tudo o que o /aluno lê e grava no Firebase do GB Admin (regras em firestore.rules).
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  doc, getDoc, setDoc, addDoc, deleteDoc, getDocs, onSnapshot, collection, query, where, orderBy, limit, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { auth, db, configurado } from "./firebase.js";
import { caminho } from "../logica/academia.js";
import { criarRegistro } from "../nuvem/auditoria-base.js";
import { comVolta } from "../logica/conta-acao.js";
import { emailConfirmacao, emailNovaSenha } from "../logica/email-proprio.js";
// E-mails do login: o BJJ Core manda com o visual dele; o do Firebase fica de reserva.
const voltaAqui = () => location.origin + location.pathname;

export { configurado };
const limpo = e => String(e || "").trim().toLowerCase();
const idAula = (turmaId, data) => `${turmaId}_${data}`;

/* ---------- Login ---------- */
export const entrar = (email, senha) => signInWithEmailAndPassword(auth, limpo(email), senha);
export async function criarConta(email, senha) {
  const c = await createUserWithEmailAndPassword(auth, limpo(email), senha);
  await emailConfirmacao(c.user, () => comVolta(c2 => sendEmailVerification(c.user, c2), voltaAqui()), voltaAqui());
  return c.user;
}
export const reenviarVerificacao = () => emailConfirmacao(auth.currentUser, () => comVolta(c => sendEmailVerification(auth.currentUser, c), voltaAqui()), voltaAqui());
// Depois de confirmar o e-mail, o "crachá" do login precisa ser renovado para o banco saber.
export async function conferirVerificacao() {
  await auth.currentUser.reload();
  await auth.currentUser.getIdToken(true);
  return auth.currentUser.emailVerified;
}
export const esqueciSenha = email => emailNovaSenha(email, () => comVolta(c => sendPasswordResetEmail(auth, limpo(email), c), voltaAqui()), voltaAqui());
export const sair = () => signOut(auth);
export const aoMudarUsuario = cb => onAuthStateChanged(auth, cb);
export const usuarioAtual = () => auth.currentUser;

/* ---------- O que vem do GB Admin (espelho) ---------- */
export async function lerAcesso(email) {
  const s = await getDoc(doc(db, "acessos", limpo(email)));
  return s.exists() ? s.data() : null;
}
export const ouvirPortal = (alunoId, cb, erro) => onSnapshot(doc(db, ...caminho("portal"), alunoId), s => cb(s.exists() ? s.data() : null), erro);
// Avaliação com estrelas do professor: as do perfil (o aluno, ou a criança da família), na hora.
export const ouvirAvaliacoesProfessor = (alunoId, cb, erro) =>
  onSnapshot(query(collection(db, ...caminho("avaliacoesProfessor")), where("alunoId", "==", alunoId)), s => cb(s.docs.map(d => ({ id: d.id, ...d.data(), criadoEm: undefined }))), erro);
export const ouvirGrade = (cb, erro) => onSnapshot(doc(db, ...caminho("portalGrade"), "atual"), s => cb(s.exists() ? s.data() : null), erro);
// Trocas e assunto extra que os professores gravam no /professor (o aluno só lê), a partir de deISO.
const lista = s => s.docs.map(d => ({ id: d.id, ...d.data() }));
export const ouvirTrocas = (deISO, cb, erro) =>
  onSnapshot(query(collection(db, ...caminho("trocasAula")), where("data", ">=", deISO)), s => cb(lista(s)), erro);
export const ouvirAssuntos = (deISO, cb, erro) =>
  onSnapshot(query(collection(db, ...caminho("assuntosAula")), where("data", ">=", deISO)), s => cb(lista(s)), erro);
export async function fotoDaAula(turmaId, data) {
  const s = await getDoc(doc(db, ...caminho("fotos"), idAula(turmaId, data)));
  return s.exists() ? s.data() : null;
}

/* ---------- Do aluno: diário (cada aula num texto JSON), metas, peso e check-in ---------- */
/* ---------- Auditoria (o dono vê quem entrou e o que fez) ---------- */
const registrarAuditoria = criarRegistro(db, auth, "aluno");
let quem = {};
export const definirQuem = q => { quem = q || {}; };
export const registrarEntrada = () => registrarAuditoria({ ...quem, tipo: "entrou" });
export const registrarAcao = (acao, alvo) => registrarAuditoria({ ...quem, tipo: "acao", acao, ...(alvo ? { alvo } : {}) });
// Registra depois que a gravação deu certo, sem mudar o que a função devolve.
const registrando = (promessa, acao, alvo) => Promise.resolve(promessa).then(r => { registrarAuditoria({ ...quem, tipo: "acao", acao, ...(alvo ? { alvo } : {}) }); return r; });

export const ouvirDiario = (alunoId, cb, erro) => onSnapshot(collection(db, ...caminho("diarios", alunoId), "aulas"), s => cb(s.docs.map(d => {
  const x = d.data();
  let aula = {};
  try { aula = JSON.parse(x.aula || "{}"); } catch { /* texto estragado: fica sem as anotações */ }
  return { ...aula, id: d.id, turmaId: x.turmaId, data: x.data };
})), erro);
export const salvarDiario = (alunoId, turmaId, data, texto) => registrando(
  setDoc(doc(db, ...caminho("diarios", alunoId), "aulas", idAula(turmaId, data)), { turmaId, data, aula: texto, atualizadoEm: serverTimestamp() }), "diario", { colecao: "aulas", id: idAula(turmaId, data) });
// Avaliação da aula (técnicas, nota de 1 a 5, o que foi difícil e o comentário; nada das anotações):
// o painel soma e o professor vê os totais e os comentários, sem nome.
export const enviarAvaliacao = (alunoId, turmaId, data, { tecnicas, nota, dificil, comentario }) =>
  setDoc(doc(db, ...caminho("avaliacoesAula"), `${alunoId}_${turmaId}_${data}`), { alunoId, turmaId, data, tecnicas, nota, dificil, comentario, criadoEm: serverTimestamp() });
export const apagarDiario = (alunoId, aulaId) => deleteDoc(doc(db, ...caminho("diarios", alunoId), "aulas", aulaId));

export const ouvirPreferencias = (alunoId, cb, erro) => onSnapshot(doc(db, ...caminho("diarios", alunoId)), s => cb(s.exists() ? s.data() : {}), erro);
export const salvarPreferencias = (alunoId, parcial) => setDoc(doc(db, ...caminho("diarios", alunoId)), parcial, { merge: true });
// Perfil editado pelo aluno (hoje, a meta da semana).
export const salvarPerfilAluno = (alunoId, parcial) => registrando(salvarPreferencias(alunoId, parcial), "perfil");

export async function listarPesos(alunoId) {
  const s = await getDocs(query(collection(db, ...caminho("diarios", alunoId), "pesos"), orderBy("data", "desc"), limit(20)));
  return s.docs.map(d => ({ id: d.id, ...d.data() }));
}
export const registrarPeso = (alunoId, { data, kg }) => registrando(addDoc(collection(db, ...caminho("diarios", alunoId), "pesos"), { data, kg }), "peso");

export const fazerCheckin = ({ id, ...dados }) => registrando(setDoc(doc(db, ...caminho("checkinsAluno"), id), { ...dados, criadoEm: serverTimestamp() }), "checkin", { colecao: "aulas", id: idAula(dados.turmaId, dados.data) });
export const meusCheckins = (alunoId, cb, erro) => onSnapshot(query(collection(db, ...caminho("checkinsAluno")), where("alunoId", "==", alunoId)), s => cb(s.docs.map(d => ({ id: d.id, ...d.data() }))), erro);
// Quem participou de uma aula (espelho do painel, últimos 30 dias).
export async function presentesDaAula(turmaId, data) {
  const s = await getDoc(doc(db, ...caminho("portalAulas"), idAula(turmaId, data)));
  return s.exists() ? s.data().presentes || [] : null;
}

/* ---------- Eventos: o pedido de inscrição (entrar ou sair) que o painel junta nos inscritos ---------- */
export const ouvirInscricoes = (alunoId, cb, erro) => onSnapshot(query(collection(db, ...caminho("inscricoesAluno")), where("alunoId", "==", alunoId)), s => cb(s.docs.map(d => ({ id: d.id, ...d.data() }))), erro);
export const pedirInscricao = ({ alunoId, eventoId, quer, acompanhantes }) => registrando(
  setDoc(doc(db, ...caminho("inscricoesAluno"), `${alunoId}_${eventoId}`), { alunoId, eventoId, quer, acompanhantes, criadoEm: serverTimestamp() }), "inscricao", { colecao: "eventos", id: eventoId });

/* ---------- Pagamentos: o "já paguei" que o painel junta na mensalidade (a recepção confere e dá baixa) ---------- */
export const ouvirAvisosPagamento = (alunoId, cb, erro) => onSnapshot(query(collection(db, ...caminho("pagamentosAluno")), where("alunoId", "==", alunoId)), s => cb(s.docs.map(d => ({ id: d.id, ...d.data() }))), erro);
export const avisarPagamento = ({ alunoId, mensalidadeId }) => registrando(
  setDoc(doc(db, ...caminho("pagamentosAluno"), `${alunoId}_${mensalidadeId}`), { alunoId, mensalidadeId, criadoEm: serverTimestamp() }), "pagamento", { colecao: "mensalidades", id: mensalidadeId });

/* ---------- Academia do aluno (BJJ Core): para saber se está ativa ---------- */
export async function lerAcademia(id) {
  const s = await getDoc(doc(db, "academias", id));
  return s.exists() ? { id: s.id, ...s.data() } : null;
}
