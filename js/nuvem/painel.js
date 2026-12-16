// Leitura e gravação dos dados das telas ("baldes" em academias/{id}/painel) e dos rostos
// (academias/{id}/rostos). O id da academia vem de quem entrou (logica/academia.js: caminho()).
import {
  collection, doc, getDoc, onSnapshot, writeBatch, deleteField, FieldPath, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { db } from "./firebase.js";
import { paraDocs } from "../logica/baldes.js";
import { caminho } from "../logica/academia.js";

// Ouve as duas coleções. Os dados das telas não esperam os rostos (pesados: só servem para a foto da turma):
// a tela abre com os dados e os rostos chegam depois (rostosProntos diz se já vieram).
export function ouvirPainel(cb, erro) {
  // servidor: já chegou uma leitura confirmada pelo banco (a cópia do aparelho pode estar incompleta).
  let docs = null, rostos = null, servidor = false;
  const avisar = () => { if (docs) cb({ docs, rostos: rostos || [], rostosProntos: rostos !== null, doServidor: servidor }); };
  const p1 = onSnapshot(collection(db, ...caminho("painel")), { includeMetadataChanges: true }, s => {
    const doServidor = !s.metadata.fromCache;
    // Só metadados (gravação confirmada, cópia que o banco confirmou de novo): nada muda.
    if (docs && !s.docChanges().length && (servidor || !doServidor)) return;
    servidor = servidor || doServidor;
    docs = Object.fromEntries(s.docs.map(d => [d.id, d.data()])); avisar();
  }, erro);
  const p2 = onSnapshot(collection(db, ...caminho("rostos")), s => { rostos = s.docs.map(d => ({ id: d.id, ...d.data() })); avisar(); }, erro);
  return () => { p1(); p2(); };
}

// Grava as diferenças (logica/baldes.js) num lote só. Documento que já existe: atualiza item por item
// (itens.<id>), para não apagar o que outra pessoa mudou em outro item do mesmo documento.
export function gravarEscritas(escritas, existentes) {
  const lote = writeBatch(db);
  for (const e of escritas) {
    const ref = doc(db, ...caminho("painel"), e.doc);
    if (e.valor) { lote.set(ref, { valor: e.valor }); continue; }
    if (existentes.has(e.doc)) {
      const pares = Object.entries(e.itens).flatMap(([id, v]) => [new FieldPath("itens", id), v === null ? deleteField() : v]);
      lote.update(ref, ...pares);
    } else {
      lote.set(ref, { itens: Object.fromEntries(Object.entries(e.itens).filter(([, v]) => v !== null)) }, { merge: true });
    }
  }
  return lote.commit();
}

// Academia nova (ainda sem painel/meta): grava os dados iniciais, sem nenhum dado de exemplo.
// Tudo num lote só, com o meta junto: ou entra tudo, ou nada.
export async function prepararAcademiaSeVazia(gerarIniciais) {
  if ((await getDoc(doc(db, ...caminho("painel"), "meta"))).exists()) return false;
  const docs = paraDocs(gerarIniciais());
  const lote = writeBatch(db);
  for (const [id, conteudo] of Object.entries(docs)) {
    lote.set(doc(db, ...caminho("painel"), id), id === "meta" ? { ...conteudo, semeadoEm: serverTimestamp() } : conteudo);
  }
  await lote.commit();
  return true;
}
