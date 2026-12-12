// Contrato por link único, lado do Firebase (contratosLink/{token}). Recebe o banco de quem chama:
// o painel usa o dele (com login) e a página /contrato/ usa um banco próprio, sem login.
import {
  doc, getDoc, setDoc, updateDoc, deleteDoc, getDocs, query, where, collection, serverTimestamp, Timestamp, writeBatch
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

export const contratosLink = db => ({
  criarLink: (token, { expiraEmMs, ...copia }) =>
    setDoc(doc(db, "contratosLink", token), { ...copia, expiraEm: Timestamp.fromMillis(expiraEmMs), criadoEm: serverTimestamp() }),
  apagarLink: token => deleteDoc(doc(db, "contratosLink", token)),
  async linksDaAcademia(academiaId) {
    const s = await getDocs(query(collection(db, "contratosLink"), where("academiaId", "==", academiaId)));
    return s.docs.map(d => { const x = d.data(); return { token: d.id, ...x, expiraEmMs: x.expiraEm?.toMillis?.() ?? 0 }; });
  },
  async lerLink(token) {
    const s = await getDoc(doc(db, "contratosLink", token));
    if (!s.exists()) return null;
    const x = s.data();
    return { token, ...x, expiraEmMs: x.expiraEm?.toMillis?.() ?? 0 };
  },
  assinarLink: (token, assinatura) =>
    updateDoc(doc(db, "contratosLink", token), { status: "assinado", assinatura: { ...assinatura, em: serverTimestamp() } }),
  // Aceite com código de verificação: o link assinado e o registro público da /validar/ juntos (tudo ou nada).
  assinarComValidacao(token, assinatura, codigo, validacao) {
    const lote = writeBatch(db);
    lote.update(doc(db, "contratosLink", token), { status: "assinado", assinatura: { ...assinatura, codigo, em: serverTimestamp() } });
    lote.set(doc(db, "validacoes", codigo), validacao);
    return lote.commit();
  }
});
