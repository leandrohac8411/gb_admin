// Firebase do portal do professor: o mesmo projeto do GB Admin, numa instância com nome próprio ("professor").
// Assim a sessão do professor não se mistura com a do painel nem com a do /aluno no mesmo navegador.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "../nuvem/config.js";

export const configurado = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
const app = configurado ? initializeApp(firebaseConfig, "professor") : null;
export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;
