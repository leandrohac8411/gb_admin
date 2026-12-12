// Página /contrato/ (aceite pelo link único): regras da tela, sem Firebase.
export const tokenDaUrl = hash => { const t = String(hash || "").replace(/^#/, ""); return /^[A-Za-z0-9]{32}$/.test(t) ? t : ""; };

export function situacaoDoLink(link, agoraMs) {
  if (!link) return "inexistente";
  if (link.status === "assinado") return "assinado";
  return agoraMs >= Number(link.expiraEmMs || 0) ? "vencido" : "pendente";
}

// Nome completo: ao menos duas palavras com duas letras ou mais.
export const nomeCompleto = nome => String(nome || "").trim().split(/\s+/).filter(p => p.length >= 2).length >= 2;
export const podeAceitar = ({ marcado, nome, imagem }) => !!marcado && ["autoriza", "nao"].includes(imagem) && nomeCompleto(nome);

const doisDig = n => String(n).padStart(2, "0");
export function rodapeAceite({ nome, em, ip }) {
  const t = Date.parse(em);
  if (!Number.isFinite(t)) return `Aceito eletronicamente por ${nome}`;
  const b = new Date(t - 3 * 3600000); // Brasília (UTC-3, sem horário de verão)
  return `Aceito eletronicamente por ${nome} em ${doisDig(b.getUTCDate())}/${doisDig(b.getUTCMonth() + 1)}/${b.getUTCFullYear()} às ${doisDig(b.getUTCHours())}:${doisDig(b.getUTCMinutes())}${ip ? ` · IP ${ip}` : ""}`;
}
