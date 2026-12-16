// Equipe da academia (BJJ Core): o papel no banco ("dono" ou "equipe") e as telas que cada perfil vê.
// A matriz de telas é a da tela Permissões (perfis[].modulos); ela vale no app (esconde telas).
// No banco, quem separa é o papel: só o dono grava Configurações, Usuários e Perfis.

export const papelDoPerfil = perfilId => (perfilId === "admin" ? "dono" : "equipe");

export const telasDoPerfil = (perfis, perfilId) => new Set((perfis || []).find(p => p.id === perfilId)?.modulos || []);

export function perfilDoEmail(usuarios, email) {
  const e = String(email || "").trim().toLowerCase();
  return (usuarios || []).find(u => u.ativo && String(u.email || "").toLowerCase() === e)?.perfilId || null;
}

// null = vê tudo (dono da academia ou dono do BJJ Core). Equipe sem perfil: só o Dashboard.
export function telasPermitidas({ usuarios, perfis, email, papel, superadmin }) {
  if (superadmin || papel === "dono") return null;
  const perfil = perfilDoEmail(usuarios, email);
  const telas = perfil ? telasDoPerfil(perfis, perfil) : new Set();
  return telas.size ? telas : new Set(["dashboard"]);
}

// Telas de detalhe seguem a permissão da lista de onde vieram.
export const rotaDaTela = rota => ({ aluno: "alunos", evento: "eventos" }[rota] || rota);

// Estagiário: fica na recepção (check-in, alunos, contratos, prospects, conversa com quem chega), sem ver
// quanto a academia recebe: nada de Financeiro, Relatórios, Planos, Produtos, Professores, Permissões e Configurações.
export const PERFIL_ESTAGIARIO = { id: "estagiario", nome: "Estagiário", descricao: "Recepção, contratos e prospects, sem financeiro",
  modulos: ["dashboard", "agenda", "checkins", "alunos", "acompanhamentos", "contratos", "prospects", "comunicacao", "mensagens"] };

// Academias criadas antes do perfil existir ganham o Estagiário uma vez; se o dono já mexeu nele, fica como está.
export function completarPerfis(perfis) {
  if (!Array.isArray(perfis) || perfis.some(p => p.id === PERFIL_ESTAGIARIO.id)) return false;
  perfis.push({ ...PERFIL_ESTAGIARIO, modulos: [...PERFIL_ESTAGIARIO.modulos] });
  return true;
}
