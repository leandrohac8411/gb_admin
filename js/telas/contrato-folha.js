// Contrato de um aluno no painel: ver, enviar o link único para o cliente aceitar pelo celular, imprimir
// (PDF) o contrato assinado e trazer os aceites feitos pela página /contrato/. Usado pela tela Contratos
// e pela ficha do aluno.
import { esc, abrirFolha, toast, dataLonga } from "../ui/util.js";
import { preencher } from "../logica/modelos.js";
import { htmlDoContrato } from "../logica/contrato-formato.js";
import { novoToken, textoParaAssinar, copiaPublica, varsDoModelo, modelosDeContrato, DIAS_DO_LINK } from "../logica/contrato-link.js";
import { receberAssinaturas, mensagemEnvio } from "../logica/contrato-recebe.js";
import { rodapeAceite } from "../logica/contrato-aceite.js";
import { htmlDoSelo } from "../logica/validacao.js";
import { contratanteDe } from "../logica/contratante.js";
import { linkWhats } from "../logica/whatsapp.js";
import { academiaAtual } from "../logica/academia.js";
import { urlDaLogo, logoAcademia } from "../ui/logo.js";
import { CONTRATO_PADRAO, atualizarContratoPadrao, camposQueFaltam } from "../logica/contrato-padrao.js";

const ENDERECO = "https://bjjcore.com.br/contrato/#";
const nuvemLink = async () => {
  const [{ db }, { contratosLink }] = await Promise.all([import("../nuvem/firebase.js"), import("../nuvem/contratos-link.js")]);
  return contratosLink(db);
};
async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); toast("Copiado!"); } catch { toast("Não deu para copiar neste navegador"); }
}
const modeloDo = (d, ct) => d.modelosDoc.find(m => m.id === ct.modeloId) || d.modelosDoc[0];
const cabecalhoDoc = d => `<div class="ct-cab"><img${logoAcademia(d.config) ? "" : ' class="padrao"'} src="${esc(urlDaLogo(d.config))}" alt=""><div><b>${esc(d.config?.academia?.nome || "")}</b></div></div>`;

// Impressão: só o contrato vai para o papel/PDF (o resto do painel some pelo CSS de impressão).
function imprimir(d, ct, texto, fimHtml) {
  document.getElementById("impressao")?.remove();
  const div = document.createElement("div");
  div.id = "impressao";
  div.innerHTML = `${cabecalhoDoc(d)}<p class="fraco">Contrato ${esc(ct.numero)}</p><div class="ct-texto ct-doc" lang="pt-BR">${htmlDoContrato(texto)}</div>${fimHtml}`;
  document.body.append(div);
  document.body.classList.add("imprimindo");
  const limpar = () => { document.body.classList.remove("imprimindo"); div.remove(); window.removeEventListener("afterprint", limpar); };
  window.addEventListener("afterprint", limpar);
  window.print();
}

export function verContrato(store, ct, aluno, pronto) {
  const d = store.dados;
  // Contrato padrão antigo (v1) sem edição da academia vira o texto novo.
  if (store.modo === "painel" && atualizarContratoPadrao(d.modelosDoc)) store.salvar({ sistema: true });
  const modelo = modeloDo(d, ct), assinado = ct.status === "assinado";
  const texto = assinado && ct.textoAssinado ? ct.textoAssinado
    : aluno && modelo ? preencher(modelo.texto, varsDoModelo(modelo, aluno, d, ct.emissao)) : "Modelo ou aluno não encontrado.";
  // O que ainda está como {{campo}}: aparece em destaque e impede enviar o link.
  const faltam = assinado ? [] : camposQueFaltam(texto);
  const rodape = assinado && ct.assinatura ? `${rodapeAceite(ct.assinatura)}${ct.assinatura.aparelho ? ` · aparelho ${ct.assinatura.aparelho}` : ""}` : "";
  // Aceite com código de verificação: quadro "Documento assinado eletronicamente" + registro técnico (IP e aparelho).
  const registro = ct.assinatura ? [ct.assinatura.ip && `IP ${ct.assinatura.ip}`, ct.assinatura.aparelho && `aparelho ${ct.assinatura.aparelho}`].filter(Boolean).join(" · ") : "";
  const fimHtml = !rodape ? "" : ct.assinatura.codigo
    ? `${htmlDoSelo({ ...ct.assinatura, numero: ct.numero, academia: d.config?.academia?.nome || "" })}${registro ? `<p class="ct-registro">Registro técnico do aceite: ${esc(registro)}</p>` : ""}`
    : `<p class="ct-rodape">${esc(rodape)}</p>`;
  const podeEnviar = !assinado && aluno && modelo && store.modo === "painel";
  // Pendente: escolhe o modelo (contratos criados antes do contrato padrão continuam no modelo antigo).
  const escolha = !assinado && store.modo === "painel" ? modelosDeContrato(d.modelosDoc) : [];
  abrirFolha((el, fechar) => {
    el.innerHTML = `<h3>${esc(ct.numero)}</h3>${escolha.length > 1 || (escolha.length && escolha[0].id !== modelo?.id) ? `<label class="forte" for="ct-modelo" style="font-size:13px">Modelo</label>
      <select class="input" id="ct-modelo">${escolha.map(m => `<option value="${esc(m.id)}"${m.id === modelo?.id ? " selected" : ""}>${esc(m.nome)}${m.id === CONTRATO_PADRAO.id ? " (padrão)" : ""}</option>`).join("")}${escolha.some(m => m.id === modelo?.id) || !modelo ? "" : `<option value="${esc(modelo.id)}" selected>${esc(modelo.nome)}</option>`}</select>` : ""}<p class="muted" style="margin:0">${esc(modelo?.nome || "")} · emitido em ${dataLonga(ct.emissao)}${ct.enviadoEm && !assinado ? ` · link enviado em ${dataLonga(ct.enviadoEm)}` : ""}</p>
      ${fimHtml}
      ${faltam.length ? `<div class="ct-faltam" role="alert"><b>Falta preencher antes de enviar:</b><ul>${faltam.map(f => `<li>${esc(f)}</li>`).join("")}</ul></div>` : ""}
      <div class="ct-doc ct-previa" lang="pt-BR">${htmlDoContrato(texto)}</div>
      <div class="acoes">${assinado
        ? '<button class="btn ghost" id="ct-pdf">Imprimir / salvar PDF</button><button class="btn" id="ct-x">Fechar</button>'
        : `<button class="btn ghost" id="ct-copiar">Copiar texto</button><button class="btn ghost" id="ct-assinar">Marcar como assinado</button>${podeEnviar ? '<button class="btn" id="ct-enviar">Enviar para assinatura</button>' : ""}`}</div>`;
    el.querySelector("#ct-modelo")?.addEventListener("change", e => {
      const id = e.target.value;
      // O contrato padrão entra em Modelos de documentos na primeira vez que for escolhido.
      if (id === CONTRATO_PADRAO.id && !d.modelosDoc.some(m => m.id === id)) d.modelosDoc.unshift({ ...CONTRATO_PADRAO });
      ct.modeloId = id;
      store.salvar(); fechar(); verContrato(store, ct, aluno, pronto);
    });
    el.querySelector("#ct-copiar")?.addEventListener("click", () => copiar(texto));
    el.querySelector("#ct-x")?.addEventListener("click", fechar);
    el.querySelector("#ct-pdf")?.addEventListener("click", () => imprimir(d, ct, texto, fimHtml));
    el.querySelector("#ct-assinar")?.addEventListener("click", () => {
      const link = ct.token;
      ct.status = "assinado"; ct.assinadoEm = new Date().toISOString().slice(0, 10); ct.textoAssinado = texto; delete ct.token;
      store.salvar(); fechar(); toast("Contrato assinado"); pronto();
      // Assinado no papel: o link enviado deixa de valer (o cliente não aceita depois).
      if (link) nuvemLink().then(n => n.apagarLink(link)).catch(e => console.error(e));
    });
    el.querySelector("#ct-enviar")?.addEventListener("click", async e => {
      if (faltam.length) { toast(`Complete antes de enviar: ${faltam[0]}`); return; }
      e.target.disabled = true;
      try { fechar(); await enviar(store, ct, aluno, modelo, pronto); }
      catch (err) { console.error(err); toast(err?.code === "permission-denied" ? "O banco recusou o link: publique as regras do Firebase (firebase deploy --only firestore:rules)." : "Não deu para gerar o link agora. Confira a internet."); }
    });
  });
}

async function enviar(store, ct, aluno, modelo, pronto = () => {}) {
  const d = store.dados, hoje = new Date().toISOString().slice(0, 10), nuvem = await nuvemLink();
  const token = novoToken(), antigo = ct.token;
  await nuvem.criarLink(token, copiaPublica({ ct, aluno, d, hojeISO: hoje, modelo, academiaId: academiaAtual(), agoraMs: Date.now() }));
  Object.assign(ct, { token, enviadoEm: hoje, textoAssinar: textoParaAssinar(aluno, d, hoje, modelo) });
  store.salvar();
  // Redesenha antes de abrir a folha do link: o redesenho fecha as folhas abertas.
  pronto();
  if (antigo) nuvem.apagarLink(antigo).catch(e => console.error(e));
  const c = contratanteDe(aluno), link = ENDERECO + token;
  const msg = mensagemEnvio({ academia: d.config?.academia?.nome || "academia", contratante: c.nome, link });
  abrirFolha((el, fechar) => {
    el.innerHTML = `<h3>Link do contrato pronto</h3><p class="muted" style="margin:0">Vale por ${DIAS_DO_LINK} dias. Quando ${esc(c.nome.split(" ")[0] || "o cliente")} aceitar, o contrato fica assinado aqui sozinho.</p>
      <textarea class="input" rows="4" readonly style="width:100%;resize:none">${esc(msg)}</textarea>
      <div class="acoes"><button class="btn ghost" id="lk-copiar">Copiar link</button>${linkWhats(c.telefone, msg) ? `<a class="btn" id="lk-whats" href="${esc(linkWhats(c.telefone, msg))}" target="_blank" rel="noopener">Abrir no WhatsApp</a>` : ""}<button class="btn ghost" id="lk-x">Fechar</button></div>`;
    el.querySelector("#lk-copiar").onclick = () => copiar(link);
    el.querySelector("#lk-x").onclick = fechar;
  });
}

// Ao abrir o painel e a tela Contratos: os aceites feitos pelo link viram contratos assinados.
export async function buscarAssinaturas(store) {
  if (store.modo !== "painel" || !academiaAtual()) return 0;
  const nuvem = await nuvemLink();
  const antes = store.dados.contratos.filter(c => c.status === "assinado").length;
  const { mudou, apagar } = receberAssinaturas(store.dados, await nuvem.linksDaAcademia(academiaAtual()));
  const n = store.dados.contratos.filter(c => c.status === "assinado").length - antes;
  if (mudou) { store.salvar({ sistema: true }); toast(`${n} contrato(s) assinado(s) pelo link`); }
  for (const t of apagar) nuvem.apagarLink(t).catch(e => console.error(e));
  return mudou ? n : 0;
}
