// Portal do aluno, lado do painel: grava o espelho (acessos, portal, portalGrade, portalAulas) e lê os
// check-ins e as inscrições dos alunos. Tudo dentro da academia (academias/{id}/...), menos os acessos:
// acessos/{email} fica na raiz (é por ele que o aluno descobre a academia dele) e leva o academiaId.
import {
  doc, getDoc, getDocs, query, where, collection, writeBatch, onSnapshot, setDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { db } from "./firebase.js";
import { caminho, academiaAtual } from "../logica/academia.js";

const RAIZ = new Set(["acessos", "acessosEquipe"]);
const ref = (colecao, id) => (RAIZ.has(colecao) ? doc(db, colecao, id) : doc(db, ...caminho(colecao), id));

// Grava o que mudou e apaga o que sumiu, em lotes (o Firestore aceita até 500 por lote).
export async function gravarEspelho({ gravar, apagar }, colecao) {
  const ops = [...gravar.map(([id, obj]) => b => b.set(ref(colecao, id), obj)), ...apagar.map(id => b => b.delete(ref(colecao, id)))];
  for (let i = 0; i < ops.length; i += 400) {
    const lote = writeBatch(db);
    ops.slice(i, i + 400).forEach(op => op(lote));
    await lote.commit();
  }
}

export async function checkinsPendentes(desdeISO) {
  const s = await getDocs(query(collection(db, ...caminho("checkinsAluno")), where("data", ">=", desdeISO)));
  // criadoEm vem do relógio do servidor (a regra exige): vira ms para a conferência do horário.
  return s.docs.map(d => { const x = d.data(); return { id: d.id, ...x, criadoEm: x.criadoEm?.toMillis?.() }; });
}

export async function apagarCheckinsAluno(ids) {
  for (let i = 0; i < ids.length; i += 400) {
    const lote = writeBatch(db);
    ids.slice(i, i + 400).forEach(id => lote.delete(doc(db, ...caminho("checkinsAluno"), id)));
    await lote.commit();
  }
}

// Só os acessos da própria academia (a regra recusa ler os das outras).
export async function lerAcessos() {
  const s = await getDocs(query(collection(db, "acessos"), where("academiaId", "==", academiaAtual())));
  return s.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function lerAulas() {
  const s = await getDocs(collection(db, ...caminho("portalAulas")));
  return s.docs.map(d => ({ id: d.id, ...d.data() }));
}

// Inscrições em eventos pedidas pelo portal (o painel junta nos inscritos e apaga).
export async function inscricoesPendentes() {
  const s = await getDocs(collection(db, ...caminho("inscricoesAluno")));
  return s.docs.map(d => { const x = d.data(); return { id: d.id, ...x, criadoEm: x.criadoEm?.toMillis?.() }; });
}

export async function apagarInscricoesAluno(ids) {
  for (let i = 0; i < ids.length; i += 400) {
    const lote = writeBatch(db);
    ids.slice(i, i + 400).forEach(id => lote.delete(doc(db, ...caminho("inscricoesAluno"), id)));
    await lote.commit();
  }
}

// Painel aberto: avisa na hora quando um aluno pede inscrição (ou cancela) pelo portal.
export const ouvirInscricoes = cb => onSnapshot(collection(db, ...caminho("inscricoesAluno")),
  s => cb(s.docs.map(d => { const x = d.data(); return { id: d.id, ...x, criadoEm: x.criadoEm?.toMillis?.() }; })),
  e => console.error(e));

// "Já paguei" mandados pelo portal (o painel marca a mensalidade e apaga o pedido).
const lerPedidos = s => s.docs.map(d => { const x = d.data(); return { id: d.id, ...x, criadoEm: x.criadoEm?.toMillis?.() }; });
export const avisosPagamentoPendentes = async () => lerPedidos(await getDocs(collection(db, ...caminho("pagamentosAluno"))));
export async function apagarAvisosPagamento(ids) {
  for (let i = 0; i < ids.length; i += 400) {
    const lote = writeBatch(db);
    ids.slice(i, i + 400).forEach(id => lote.delete(doc(db, ...caminho("pagamentosAluno"), id)));
    await lote.commit();
  }
}
export const ouvirAvisosPagamento = cb => onSnapshot(collection(db, ...caminho("pagamentosAluno")), s => cb(lerPedidos(s)), e => console.error(e));

// Portal do professor: acessos (raiz, com academiaId), trocas de aula e presenças pela foto.
export async function lerAcessosEquipe() {
  const s = await getDocs(query(collection(db, "acessosEquipe"), where("academiaId", "==", academiaAtual())));
  return s.docs.map(d => ({ id: d.id, ...d.data() }));
}
const lerTrocas = s => s.docs.map(d => { const x = d.data(); return { id: d.id, ...x, em: x.em?.toMillis?.() ?? x.em ?? null }; });
async function apagarDe(colecao, ids) {
  for (let i = 0; i < ids.length; i += 400) {
    const lote = writeBatch(db);
    ids.slice(i, i + 400).forEach(id => lote.delete(doc(db, ...caminho(colecao), id)));
    await lote.commit();
  }
}
export const trocasPendentes = async () => lerTrocas(await getDocs(collection(db, ...caminho("trocasAula"))));
export const apagarTrocas = ids => apagarDe("trocasAula", ids);
export const ouvirTrocas = cb => onSnapshot(collection(db, ...caminho("trocasAula")), s => cb(lerTrocas(s)), e => console.error(e));
// Escala mudada no painel: grava também a troca, que é a verdade para os professores (regra do banco).
export const gravarTroca = ({ turmaId, data, de, para }) =>
  setDoc(doc(db, ...caminho("trocasAula"), `${turmaId}_${data}`), { turmaId, data, de, para: para || null, em: serverTimestamp() });
export const eventosProfessorPendentes = async () => lerPedidos(await getDocs(collection(db, ...caminho("eventosProfessor"))));
export const apagarEventosProfessor = ids => apagarDe("eventosProfessor", ids);
export const ouvirEventosProfessor = cb => onSnapshot(collection(db, ...caminho("eventosProfessor")), s => cb(lerPedidos(s)), e => console.error(e));
export const participacoesProfessorPendentes = async () => lerPedidos(await getDocs(collection(db, ...caminho("participacaoProfessor"))));
export const apagarParticipacoesProfessor = ids => apagarDe("participacaoProfessor", ids);
export const ouvirParticipacoesProfessor = cb => onSnapshot(collection(db, ...caminho("participacaoProfessor")), s => cb(lerPedidos(s)), e => console.error(e));
// Avaliação com estrelas do professor: as mensais dos kids entram na ficha; as do aluno, para a ficha do adulto.
export const ouvirAvaliacoesKids = cb => onSnapshot(query(collection(db, ...caminho("avaliacoesProfessor")), where("tipo", "==", "mes")), s => cb(lerPedidos(s)), e => console.error(e));
export const avaliacoesDoAluno = async alunoId => lerPedidos(await getDocs(query(collection(db, ...caminho("avaliacoesProfessor")), where("alunoId", "==", alunoId))));
// Avaliação da aula pelo aluno: o painel soma em avaliacoesAula (balde por mês) e manda ao professor só os totais.
export const avaliacoesAulaPendentes = async () => lerPedidos(await getDocs(collection(db, ...caminho("avaliacoesAula"))));
export const apagarAvaliacoesAula = ids => apagarDe("avaliacoesAula", ids);
export const ouvirAvaliacoesAula = cb => onSnapshot(collection(db, ...caminho("avaliacoesAula")), s => cb(lerPedidos(s)), e => console.error(e));
export const presencasProfessorPendentes = async () => lerPedidos(await getDocs(collection(db, ...caminho("presencasProfessor"))));
export const apagarPresencasProfessor = ids => apagarDe("presencasProfessor", ids);
export const ouvirPresencasProfessor = cb => onSnapshot(collection(db, ...caminho("presencasProfessor")), s => cb(lerPedidos(s)), e => console.error(e));
export async function lerAssuntos(deISO, ateISO) {
  const s = await getDocs(query(collection(db, ...caminho("assuntosAula")), where("data", ">=", deISO), where("data", "<=", ateISO)));
  return s.docs.map(d => ({ id: d.id, ...d.data() }));
}

// Bot do WhatsApp: a chave (só o hash, o dono grava), o status (o api/bot.php grava) e os pedidos esperando o painel.
export async function lerBot() {
  const ler = id => getDoc(doc(db, ...caminho("integracoes"), id)).then(s => (s.exists() ? s.data() : null)).catch(() => null);
  const [config, status] = await Promise.all([ler("bot"), ler("botStatus")]);
  return { config, status };
}
export const salvarBot = dados => setDoc(doc(db, ...caminho("integracoes"), "bot"), dados);
export const ouvirPedidosBot = cb => onSnapshot(collection(db, ...caminho("entradaBot")), s => cb(lerPedidos(s)), e => console.error(e));
export async function apagarPedidosBot(ids) {
  for (let i = 0; i < ids.length; i += 400) {
    const lote = writeBatch(db);
    ids.slice(i, i + 400).forEach(id => lote.delete(doc(db, ...caminho("entradaBot"), id)));
    await lote.commit();
  }
}
