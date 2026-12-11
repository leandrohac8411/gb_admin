// E-mails do login com a cara do BJJ Core (api/email-conta.php, na Hostinger).
// Se o BJJ Core não conseguir mandar (chave não instalada, PHP fora do ar, rodando local), usa o e-mail padrão do Firebase:
// ninguém pode ficar sem o e-mail. Só o limite de tentativas do servidor vira erro.
export const ENDERECO = "/api/email-conta.php";

export async function pedirEmail(corpo, buscar = globalThis.fetch) {
  let r;
  try {
    r = await buscar(ENDERECO, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  } catch { return false; }
  if (r.status === 429) throw Object.assign(new Error("Muitas tentativas"), { code: "auth/too-many-requests" });
  if (!r.ok) return false;
  try { return (await r.json())?.enviado === true; } catch { return false; }
}

// reserva(): manda o e-mail padrão do Firebase.
export async function emailConfirmacao(usuario, reserva, voltar, buscar) {
  const idToken = await usuario.getIdToken();
  if (await pedirEmail({ tipo: "verificar", idToken, voltar }, buscar)) return;
  await reserva();
}

export async function emailNovaSenha(email, reserva, voltar, buscar) {
  if (await pedirEmail({ tipo: "senha", email: String(email || "").trim().toLowerCase(), voltar }, buscar)) return;
  await reserva();
}
