// BJJ Core multiacademia: o diário do aluno saiu da raiz do banco (diarios/{alunoId}) para dentro
// da academia (academias/{id}/diarios/{alunoId}). Quem leva é o próprio aluno, no primeiro acesso:
// assim ninguém mais lê o diário (nem a equipe, nem o dono do BJJ Core). Pode rodar de novo sem duplicar:
// cada aula e cada peso mantém o id, e o antigo só é apagado depois de copiado.
import { doc, getDoc, getDocs, setDoc, deleteDoc, collection, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { db } from "./firebase.js";
import { caminho } from "../logica/academia.js";
import { carimbarDiario } from "../logica/carimbo.js";

export async function migrarDiarioAntigo(alunoId) {
  let movidos = 0, recusados = 0;
  try {
    for (const sub of ["aulas", "pesos"]) {
      const antigos = await getDocs(collection(db, "diarios", alunoId, sub));
      // Um por um: a regra exige o carimbo de agora (request.time) e a turma na grade atual. O que ela
      // recusar (turma que saiu da grade, por exemplo) fica guardado no lugar antigo; só o copiado é apagado.
      for (const d of antigos.docs) {
        try {
          await setDoc(doc(db, ...caminho("diarios", alunoId, sub), d.id), carimbarDiario(sub, d.data(), serverTimestamp()));
        } catch (e) { recusados++; console.warn("diário antigo não copiado", sub, d.id, e?.code); continue; }
        await deleteDoc(d.ref).catch(() => {});
        movidos++;
      }
    }
    // A meta por semana: copia só se ainda não existe dentro da academia.
    const prefsAntigas = await getDoc(doc(db, "diarios", alunoId));
    if (prefsAntigas.exists() && !(await getDoc(doc(db, ...caminho("diarios", alunoId)))).exists()) {
      const { metaSemanal } = prefsAntigas.data();
      if (Number.isInteger(metaSemanal)) await setDoc(doc(db, ...caminho("diarios", alunoId)), { metaSemanal });
    }
  } catch (e) {
    // Sem diário antigo, ou a regra já não deixa ler a raiz: segue sem ele (o portal abre normal).
    if (e?.code !== "permission-denied") console.error(e);
  }
  if (recusados) console.warn(`${recusados} registro(s) do diário antigo ficaram no lugar antigo`);
  return movidos;
}
