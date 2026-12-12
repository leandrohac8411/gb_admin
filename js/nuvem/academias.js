// BJJ Core multiacademia, lado do Firebase: de qual academia é cada conta (membros/{uid}),
// convites da equipe (convites/{email}), a academia (academias/{id}) e o resumo para o limite do plano.
import {
  doc, getDoc, setDoc, deleteDoc, getDocs, query, where, collection, serverTimestamp, writeBatch
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { db } from "./firebase.js";
import { caminho, emAcademia } from "../logica/academia.js";

const limpo = e => String(e || "").trim().toLowerCase();
const dadosOuNada = s => (s.exists() ? { id: s.id, ...s.data() } : null);

export const lerMembro = async uid => dadosOuNada(await getDoc(doc(db, "membros", uid)));
export const lerConvite = async email => dadosOuNada(await getDoc(doc(db, "convites", limpo(email))));
export const lerAcademia = async id => (id ? dadosOuNada(await getDoc(doc(db, "academias", id))) : null);

// Aceitar o convite: a própria pessoa cria o registro dela (a regra confere o convite e o e-mail confirmado).
export async function aceitarConvite(uid, membro) {
  await setDoc(doc(db, "membros", uid), membro);
  return membro;
}

// Convite pendente (o dono da academia convida a equipe; o superadmin convida o dono).
export const criarConvite = (email, { academiaId, papel, nome }) =>
  setDoc(doc(db, "convites", limpo(email)), { academiaId, papel, nome: String(nome || "").trim(), criadoEm: serverTimestamp() });

export const apagarConvite = email => deleteDoc(doc(db, "convites", limpo(email)));

// Tirar alguém da equipe: apaga o registro de membro (pelo e-mail, dentro da academia) e o convite pendente.
export async function apagarMembroPorEmail(academiaId, email) {
  const s = await getDocs(query(collection(db, "membros"), where("academiaId", "==", academiaId), where("email", "==", limpo(email))));
  await Promise.all([...s.docs.map(d => deleteDoc(d.ref)), apagarConvite(email).catch(() => {})]);
  return s.size;
}

// Quantos alunos ativos (o limite do plano); lido pelo painel de dono do BJJ Core.
export const gravarResumo = alunosAtivos =>
  setDoc(doc(db, ...caminho("resumo"), "atual"), { alunosAtivos, atualizadoEm: serverTimestamp() });

// ---------- Painel do dono do BJJ Core (só o superadmin grava; a regra confere) ----------
export async function listarAcademias() {
  const s = await getDocs(collection(db, "academias"));
  return s.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function lerResumo(academiaId) {
  const s = await getDoc(doc(db, ...emAcademia(academiaId, "resumo", "atual")));
  return s.exists() ? s.data() : null;
}

// Cria a academia (ativa), os documentos iniciais do painel (sem exemplos) e o convite do responsável.
// Num lote só: ou entra tudo, ou nada.
export async function criarAcademia(id, { nome, cidade, plano, emailDono }, docsIniciais) {
  const lote = writeBatch(db);
  lote.set(doc(db, "academias", id), { nome, cidade, status: "ativa", plano, criadaEm: serverTimestamp(), contato: { email: limpo(emailDono) } });
  for (const [docId, conteudo] of Object.entries(docsIniciais)) {
    lote.set(doc(db, ...emAcademia(id, "painel", docId)), docId === "meta" ? { ...conteudo, semeadoEm: serverTimestamp() } : conteudo);
  }
  lote.set(doc(db, "convites", limpo(emailDono)), { academiaId: id, papel: "dono", nome: "Administrador", criadoEm: serverTimestamp() });
  await lote.commit();
}

export const mudarStatus = (id, status) => setDoc(doc(db, "academias", id), { status }, { merge: true });
export const mudarPlano = (id, plano) => setDoc(doc(db, "academias", id), { plano }, { merge: true });

// ---------- Migração da GB Sobradinho (raiz do banco → academias/{id}); só o superadmin ----------
const registros = s => Object.fromEntries(s.docs.map(d => [d.id, d.data()]));
export const lerColecaoAntiga = async nome => registros(await getDocs(collection(db, nome)));
export const lerColecaoDaAcademia = async (academiaId, nome) => registros(await getDocs(collection(db, ...emAcademia(academiaId, nome))));

// Grava { id: dados } em lotes pequenos (fotos, rostos e o painel são documentos grandes; o pedido tem limite de 10 MiB).
// merge: junta com o que já está lá (o painel copiado de novo nunca sobrescreve item existente).
export async function gravarEmLote(partes, docs, tamanho = 10, { merge = false } = {}) {
  const lista = Object.entries(docs);
  for (let i = 0; i < lista.length; i += tamanho) {
    const lote = writeBatch(db);
    for (const [id, dados] of lista.slice(i, i + tamanho)) lote.set(doc(db, ...partes, id), dados, { merge });
    await lote.commit();
  }
  return lista.length;
}

export async function apagarColecaoAntiga(nome) {
  const ids = Object.keys(await lerColecaoAntiga(nome));
  for (let i = 0; i < ids.length; i += 400) {
    const lote = writeBatch(db);
    for (const id of ids.slice(i, i + 400)) lote.delete(doc(db, nome, id));
    await lote.commit();
  }
  return ids.length;
}

// A academia migrada: cria só se ainda não existe (rodar de novo não mexe no plano nem na data).
export async function garantirAcademia(id, dados) {
  if ((await getDoc(doc(db, "academias", id))).exists()) return false;
  await setDoc(doc(db, "academias", id), { ...dados, status: "ativa", criadaEm: serverTimestamp() });
  return true;
}
export const gravarMembro = (uid, membro) => setDoc(doc(db, "membros", uid), membro);
// Carimbo da hora do servidor (a regra exige request.time em rosto, foto e diário).
export const agoraServidor = () => serverTimestamp();
