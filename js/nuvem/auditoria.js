// Auditoria do painel (usa o Firebase do painel).
import { auth, db } from "./firebase.js";
import { criarRegistro, lerAuditoria as ler, apagarAntigos as apagar } from "./auditoria-base.js";

export const registrarAuditoria = criarRegistro(db, auth, "painel");
export const lerAuditoria = opcoes => ler(db, opcoes);
export const apagarAntigos = limite => apagar(db, limite);
