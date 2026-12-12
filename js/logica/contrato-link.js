// Contrato por link único: o painel congela o texto (com o CPF completo, só no painel) e publica uma
// cópia com o CPF mascarado em contratosLink/{token}. O cliente aceita pela página /contrato/ e o painel
// traz o aceite de volta para o contrato do aluno.
import { preencher, varsDoContrato, varsParaContato } from "./modelos.js";
import { CONTRATO_PADRAO } from "./contrato-padrao.js";
import { mascararCpf } from "./documentos-br.js";
import { contratanteDe } from "./contratante.js";
import { logoValida } from "./portal.js";

const LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
export const DIAS_DO_LINK = 30;
export const TOKEN_OK = /^[A-Za-z0-9]{32}$/;

export function novoToken(aleatorio = a => globalThis.crypto.getRandomValues(a)) {
  const bytes = aleatorio(new Uint8Array(32));
  let t = "";
  for (const b of bytes) t += LETRAS[b % 62];
  return t;
}

// Os mesmos campos da prévia do painel: contrato padrão com os dados do contrato; outro modelo, os do contato.
export const varsDoModelo = (modelo, aluno, d, hojeISO) => (modelo?.id === CONTRATO_PADRAO.id ? varsDoContrato : varsParaContato)(aluno, d, hojeISO);
// O uso de imagem é escolhido pelo cliente no aceite: o {{imagem}} fica no texto até lá.
const paraLink = (modelo, aluno, d, hojeISO) => { const v = varsDoModelo(modelo, aluno, d, hojeISO); delete v.imagem; return v; };
export const textoComImagem = (texto, imagem) => String(texto || "").replaceAll("{{imagem}}", imagem === "autoriza" ? "autoriza" : imagem === "nao" ? "não autoriza" : "[escolha abaixo]");

export const textoParaAssinar = (aluno, d, hojeISO, modelo) => preencher(modelo?.texto || "", paraLink(modelo, aluno, d, hojeISO));

export function copiaPublica({ ct, aluno, d, hojeISO, modelo, academiaId, agoraMs }) {
  const v = paraLink(modelo, aluno, d, hojeISO), c = contratanteDe(aluno);
  if (v.cpf) v.cpf = mascararCpf(c.cpf);
  const ac = d.config?.academia || {};
  return {
    academiaId, academia: ac.nome || "", logo: logoValida(ac.logo) || "", numero: ct.numero,
    texto: preencher(modelo?.texto || "", v), contratante: c.nome, cpf: mascararCpf(c.cpf), status: "pendente",
    expiraEmMs: agoraMs + DIAS_DO_LINK * 86400000
  };
}

// Hora do aceite (texto ISO ou Timestamp do Firestore) → ISO; e a data no fuso de Brasília.
export const emISO = em => (typeof em === "string" ? em : em?.toDate ? em.toDate().toISOString() : "");
const dataBrasilia = iso => (iso ? new Date(Date.parse(iso) - 3 * 3600000).toISOString().slice(0, 10) : "");

export function aplicarAssinatura(ct, aluno, link) {
  const a = link.assinatura || {}, em = emISO(a.em);
  ct.status = "assinado";
  ct.assinadoEm = dataBrasilia(em);
  ct.assinatura = { nome: a.nome, imagem: a.imagem, em, carimboEm: a.carimboEm || "", ip: a.ip, aparelho: a.aparelho, selo: a.selo,
    ...(a.codigo ? { codigo: a.codigo, cpf: a.cpf || "" } : {}) };
  ct.textoAssinado = textoComImagem(ct.textoAssinar, a.imagem);
  if (aluno) aluno.autorizaImagem = a.imagem === "autoriza";
}



// Modelos que servem para um contrato: o padrão primeiro (mesmo que a academia ainda não o tenha
// adicionado em Modelos de documentos), depois os outros do tipo Contrato.
export function modelosDeContrato(modelosDoc) {
  const outros = (modelosDoc || []).filter(m => m.tipo === "Contrato" && m.id !== CONTRATO_PADRAO.id);
  return [(modelosDoc || []).find(m => m.id === CONTRATO_PADRAO.id) || CONTRATO_PADRAO, ...outros];
}
