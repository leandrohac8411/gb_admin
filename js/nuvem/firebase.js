// Firebase do GB Admin: login e banco. Mesmo esquema do Diário de Tatame.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail,
  createUserWithEmailAndPassword, sendEmailVerification
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, terminate, clearIndexedDbPersistence
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./config.js";
import { comVolta } from "../logica/conta-acao.js";

export const configurado = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

const app = configurado ? initializeApp(firebaseConfig) : null;
export const auth = app ? getAuth(app) : null;
export const db = app ? initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  ignoreUndefinedProperties: true
}) : null;

export const entrar = (email, senha) => signInWithEmailAndPassword(auth, email.trim().toLowerCase(), senha);
export const sair = () => signOut(auth);
// Sair de verdade: além de deslogar, apaga a cópia dos dados guardada no aparelho.
export async function sairELimpar() {
  await signOut(auth);
  try { await terminate(db); await clearIndexedDbPersistence(db); } catch { /* segue mesmo assim */ }
  location.replace(location.pathname);
}
export const redefinirSenha = email => comVolta(c => sendPasswordResetEmail(auth, email.trim().toLowerCase(), c), location.origin + location.pathname);
export const aoMudarUsuario = cb => onAuthStateChanged(auth, cb);
export const usuarioAtual = () => auth.currentUser;

// Primeiro acesso da equipe convidada (BJJ Core): cria a senha e manda o e-mail de confirmação.
// O registro de membro só nasce com o e-mail confirmado (a regra confere).
export async function criarConta(email, senha) {
  const c = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), senha);
  await comVolta(c2 => sendEmailVerification(c.user, c2), location.origin + location.pathname);
  return c.user;
}
export const reenviarVerificacao = () => comVolta(c => sendEmailVerification(auth.currentUser, c), location.origin + location.pathname);
// Depois de clicar no link do e-mail: recarrega a conta e renova o token (as regras leem email_verified dele).
export async function conferirVerificacao() {
  await auth.currentUser.reload();
  await auth.currentUser.getIdToken(true);
  return auth.currentUser.emailVerified;
}
