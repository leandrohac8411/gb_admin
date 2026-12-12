// Saudação do painel: o usuário que entrou (pelo e-mail do login) em Permissões › Usuários dá o nome e o
// "Bem-vindo/Bem-vinda". Sem cadastro lá, vale o padrão (nome da lista de admins da configuração do login).
export function usuarioDaSaudacao(usuarios, email, padrao) {
  const e = String(email || "").trim().toLowerCase();
  const u = e ? (usuarios || []).find(x => String(x.email || "").toLowerCase() === e) : null;
  if (u) return { nome: u.nome || "", sexo: u.sexo === "F" ? "F" : "M" };
  return { nome: padrao?.nome || "", sexo: padrao?.sexo === "F" ? "F" : "M" };
}
export const textoSaudacao = u => `${u.sexo === "F" ? "Bem-vinda" : "Bem-vindo"}, ${String(u.nome || "").trim().split(/\s+/)[0] || "visitante"}`;
// Nome de quem entrou no painel: nunca o começo do e-mail. Sem nome de verdade (vazio, o "Responsável" antigo
// ou o começo do e-mail gravado na migração), aparece "Administrador".
export function nomeDoMembro(membro, email) {
  const nome = String(membro?.nome || "").trim();
  const inicio = String(email || "").split("@")[0].trim().toLowerCase();
  if (!nome || nome === "Responsável" || nome.toLowerCase() === inicio) return "Administrador";
  return nome;
}

// Primeiro acesso do dono sem nome de verdade (e fora de Permissões › Usuários): o painel pergunta o nome
// uma vez. A equipe já entra pelo cadastro em Usuários, com nome; o suporte do BJJ Core não é perguntado.
export function precisaPerguntarNome({ usuarios, email, membro, suporte = false, dispensado = false }) {
  if (suporte || dispensado || membro?.papel !== "dono") return false;
  const e = String(email || "").trim().toLowerCase();
  if ((usuarios || []).some(u => String(u.email || "").toLowerCase() === e)) return false;
  return nomeDoMembro(membro, e) === "Administrador";
}

// O nome respondido vira o cadastro do dono em Usuários, com o perfil Administrador.
export const usuarioDoDono = ({ id, nome, sexo, email }) =>
  ({ id, ativo: true, nome: String(nome || "").trim(), email: String(email || "").trim().toLowerCase(), sexo: sexo === "F" ? "F" : "M", perfilId: "admin" });
