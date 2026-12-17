// Auditoria: gravar e ler academias/{a}/auditoria. Sem Firebase próprio: cada app (painel, professor, aluno)
// passa o db e o auth dele. Uma falha ao registrar nunca derruba a ação de quem está usando.
import {
  addDoc, collection, deleteDoc, getDocs, limit, orderBy, query, serverTimestamp, startAfter, where, Timestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { caminho } from "../logica/academia.js";
import { DIAS_RETENCAO } from "../logica/auditoria.js";

const semVazios = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ""));

export function criarRegistro(db, auth, app) {
  return async function registrarAuditoria(evento) {
    try {
      const uid = auth?.currentUser?.uid;
      if (!uid) return;
      await addDoc(collection(db, ...caminho("auditoria")), semVazios({ ...evento, app, uid, nome: String(evento.nome || "Alguém").slice(0, 120), em: serverTimestamp() }));
    } catch (e) { console.error("auditoria:", e); }
  };
}

// Mais recentes primeiro, 200 por vez; depoisDe = o último documento da página anterior.
export async function lerAuditoria(db, { desdeMs, depoisDe = null, limite = 200 }) {
  const partes = [orderBy("em", "desc")];
  if (desdeMs) partes.unshift(where("em", ">=", Timestamp.fromMillis(desdeMs)));
  if (depoisDe) partes.push(startAfter(depoisDe));
  partes.push(limit(limite));
  const s = await getDocs(query(collection(db, ...caminho("auditoria")), ...partes));
  const eventos = s.docs.map(d => { const x = d.data(); return { id: d.id, ...x, em: x.em?.toMillis?.() ?? Date.now() }; });
  return { eventos, ultimo: s.docs[s.docs.length - 1] || null, fim: s.docs.length < limite };
}

export async function apagarAntigos(db, limite = 100) {
  const corte = Timestamp.fromMillis(Date.now() - DIAS_RETENCAO * 864e5);
  const s = await getDocs(query(collection(db, ...caminho("auditoria")), where("em", "<", corte), limit(limite)));
  await Promise.all(s.docs.map(d => deleteDoc(d.ref)));
  return s.size;
}
