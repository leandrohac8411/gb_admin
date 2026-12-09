// BJJ Core multiacademia: cada academia mora em academias/{id}/... no Firestore.
// Aqui ficam o prefixo desses caminhos (montado num lugar só), a conta do limite do plano,
// a decisão do que abrir para quem entrou e o convite da equipe. Sem Firebase: só lógica.

// Dono do BJJ Core (o Leandro). O mesmo UID está em firestore.rules (função superadmin()).
export const SUPERADMIN_UID = "Uhr6XYnS5jcaLEB05MaJFW11Msu1";

export function emAcademia(academiaId, ...partes) {
  if (!academiaId) throw new Error("Sem academia: entre de novo.");
  return ["academias", academiaId, ...partes];
}

// A academia de quem entrou (equipe: membros/{uid}; aluno: acessos/{email}). Uma por conta.
let atual = null;
export const definirAcademiaAtual = id => { atual = id || null; };
export const academiaAtual = () => atual;
export const caminho = (...partes) => emAcademia(atual, ...partes);

export function idDaAcademia(nome) {
  return String(nome || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "");
}

export const contarAtivos = alunos => (alunos || []).filter(a => a?.status === "ativo").length;

// Plano: aviso com 90% ocupado; "cheio" no limite (aí o cadastro de aluno novo trava).
export function situacaoDoLimite(ativos, limite) {
  const lim = Number(limite);
  if (!Number.isFinite(lim) || lim <= 0) return { nivel: "ok", restantes: Infinity };
  const restantes = Math.max(0, lim - ativos);
  return { nivel: ativos >= lim ? "cheio" : ativos >= lim * 0.9 ? "aviso" : "ok", restantes };
}

export function textoDoLimite(situacao, limite) {
  if (situacao.nivel === "cheio") return `Seu plano chegou a ${limite} alunos ativos. Para cadastrar mais, fale com o BJJ Core.`;
  if (situacao.nivel === "aviso") {
    const n = situacao.restantes;
    return `Falta${n === 1 ? "" : "m"} ${n} vaga${n === 1 ? "" : "s"} no seu plano (${limite - n} de ${limite}).`;
  }
  return "";
}

// O que abrir para quem acabou de entrar no painel.
//  bjjcore: o dono do BJJ Core sem academia própria ativa (vai para o painel de dono);
//  painel: membro de academia ativa; aceitar: tem convite e e-mail confirmado;
//  verificar: tem convite mas falta confirmar o e-mail; suspensa; semAcesso.
export function decidirEntrada({ superadmin, emailVerificado, membro, convite, academia }) {
  if (membro) {
    if (academia?.status === "ativa") return { tipo: "painel", academiaId: membro.academiaId };
    if (superadmin) return { tipo: "bjjcore" };
    if (academia?.status === "suspensa") return { tipo: "suspensa", academiaId: membro.academiaId };
    return { tipo: "semAcesso" };
  }
  if (superadmin) return { tipo: "bjjcore" };
  if (convite) return emailVerificado ? { tipo: "aceitar", academiaId: convite.academiaId } : { tipo: "verificar" };
  return { tipo: "semAcesso" };
}

export function membroDoConvite(convite, { email, nome }) {
  return {
    academiaId: convite.academiaId,
    papel: convite.papel === "dono" ? "dono" : "equipe",
    email: String(email || "").trim().toLowerCase(),
    nome: String(convite.nome || nome || "").trim()
  };
}

export function mensagemConvite({ email, academia, papel }) {
  return `Olá! Você foi convidado${papel === "dono" ? " como responsável" : ""} para o painel da ${academia} no BJJ Core.\n`
    + `1. Abra admin.bjjcore.com.br\n2. Toque em "Primeiro acesso" e use o e-mail ${email}\n3. Crie sua senha e confirme o e-mail que vai chegar.`;
}

// O limite do plano para as telas: null fora do painel logado (demonstração) ou sem plano.
export function limiteDoStore(store) {
  const limite = Number(store?.academia?.plano?.limiteAlunos);
  if (store?.modo !== "painel" || !Number.isFinite(limite) || limite <= 0) return null;
  const ativos = contarAtivos(store.dados?.alunos), s = situacaoDoLimite(ativos, limite);
  return { ativos, limite, nivel: s.nivel, restantes: s.restantes, texto: textoDoLimite(s, limite) };
}
