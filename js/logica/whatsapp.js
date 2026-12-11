// Telefone salvo → número do WhatsApp (55 + DDD + número). Sem DDD não dá para saber o número completo.
export function numeroWhats(telefone) {
  let n = String(telefone ?? "").replace(/\D/g, "").replace(/^0+/, "");
  if (n.length === 10 || n.length === 11) n = "55" + n;
  return /^55\d{10,11}$/.test(n) ? n : null;
}

// Link que abre a conversa (no celular, o app; no computador, o WhatsApp Web), com a mensagem já escrita.
export function linkWhats(telefone, texto = "") {
  const n = numeroWhats(telefone);
  return n ? `https://wa.me/${n}${texto ? `?text=${encodeURIComponent(texto)}` : ""}` : null;
}
