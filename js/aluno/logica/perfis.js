// Família no portal: um login com vários perfis (o adulto e os filhos). A escolha fica no aparelho.
export const chaveDoPerfil = email => `bjj-perfil:${String(email || "").trim().toLowerCase()}`;

export function listaDePerfis(acesso) {
  const perfis = acesso?.perfis;
  if (!perfis || !Object.keys(perfis).length) return [{ id: acesso?.alunoId, nome: acesso?.nome || "", kids: false }];
  const lista = Object.entries(perfis).map(([id, p]) => ({ id, nome: p?.nome || "", kids: !!p?.kids }));
  return lista.sort((x, y) => (y.id === acesso.alunoId) - (x.id === acesso.alunoId) || x.nome.localeCompare(y.nome, "pt-BR"));
}

export const perfilInicial = (acesso, guardado) => (guardado && acesso?.perfis && guardado in acesso.perfis ? guardado : acesso?.alunoId);

export function acessoDoPerfil(acesso, id) {
  const p = acesso?.perfis?.[id];
  return p ? { ...acesso, alunoId: id, nome: p.nome } : { ...acesso };
}
