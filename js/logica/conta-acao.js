// Página /conta: abre os links dos e-mails do login (confirmar e-mail, criar senha nova, desfazer troca de e-mail).
// Aqui só a parte sem Firebase: ler o link, conferir para onde voltar e o texto do botão.
const MODOS = ["verifyEmail", "resetPassword", "recoverEmail"];

export function lerAcao(busca) {
  const p = new URLSearchParams(busca || "");
  const modo = p.get("mode") || "";
  return { modo: MODOS.includes(modo) ? modo : "", codigo: p.get("oobCode") || "", voltar: voltarSeguro(p.get("continueUrl")) };
}

// Só volta para o próprio sistema (nada de mandar a pessoa para outro site pelo link).
export function voltarSeguro(url) {
  let u;
  try { u = new URL(String(url || "")); } catch { return ""; }
  const host = u.hostname;
  const nosso = u.protocol === "https:" && (host === "bjjcore.com.br" || host.endsWith(".bjjcore.com.br") || host === "admin-gbsob.vercel.app");
  const local = u.protocol === "http:" && (host === "localhost" || host === "127.0.0.1");
  return nosso || local ? u.href : "";
}

export function destino(url) {
  const u = new URL(url);
  if (u.hostname.startsWith("aluno.") || u.pathname.startsWith("/aluno")) return "Abrir o portal do aluno";
  if (u.hostname.startsWith("professor.") || u.pathname.startsWith("/professor")) return "Abrir o portal do professor";
  return "Entrar no painel";
}

export function senhaOk(senha, repetir) {
  if (String(senha || "").length < 8) return "A senha precisa ter pelo menos 8 caracteres.";
  if (senha !== repetir) return "As duas senhas não estão iguais.";
  return "";
}

// Ao mandar o e-mail do login, leva junto o endereço do app (vira o botão de volta na /conta).
// Se o Firebase recusar o endereço (domínio ainda não autorizado), manda sem ele: o e-mail não pode deixar de sair.
const SEM_VOLTA = ["auth/unauthorized-continue-uri", "auth/invalid-continue-uri", "auth/missing-continue-uri"];
export async function comVolta(enviar, url) {
  try { return await enviar({ url }); }
  catch (e) { if (SEM_VOLTA.includes(e?.code)) return enviar(undefined); throw e; }
}
