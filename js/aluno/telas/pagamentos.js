// Portal do aluno: Pagamentos (#pagamentos/aPagar ou #pagamentos/pagos). Abas "A pagar" e "Pagos".
// O que aparece é o espelho das mensalidades do próprio aluno (GB Admin). Pix "copia e cola" com o valor,
// "Já paguei" (a recepção confere no extrato e dá baixa) e recibo para imprimir ou salvar em PDF.
import { hojeISO } from "../logica/datas.js";
import { esc, dataLonga, mesAno, toast, abrirFolha, perguntar } from "../ui/util.js";
import { situacaoDoPortal, abaInicial, pixDaMensalidade } from "../../logica/portal-financeiro.js";
import { svgQR } from "../../logica/qrcode.js";
import { statusMensalidade } from "../../logica/financeiro.js";
import { avisarPagamento } from "../dados.js";

const reais = v => `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
// Taxa de matrícula aparece pelo nome, não pelo mês.
const mesDe = (comp, m) => (m?.tipo === "matricula" ? "Taxa de matrícula" : mesAno(`${comp}-01`));
const mesExtenso = comp => mesDe(comp).toLowerCase().replace(" ", " de "); // "outubro de 2026"
const mesesTexto = n => (n > 1 ? ` · ${n} meses` : "");
let aba = null;

function situacaoTexto(s, fin) {
  if (s.tipo === "coberto") return ["ok", `Plano pago até ${mesExtenso(fin.cobertoAte)}.`];
  if (s.tipo === "cartao") return ["ok", "Cobrança automática no cartão de crédito."];
  if (s.tipo === "emDia") return ["ok", "Tudo em dia ✓"];
  return null;
}

function abrirPix(pix, m, nome) {
  const codigo = pixDaMensalidade(pix, m, nome);
  abrirFolha((el, fechar) => {
    el.innerHTML = `<h3>Pagar com Pix</h3>
      <p class="muted" style="margin:0">${esc(mesDe(m.competencia, m))} · <b>${reais(m.valor)}</b><br>Para: ${esc(pix.nome)}</p>
      <div class="pix-qr">${svgQR(codigo)}<small>Pagando de outro aparelho? Leia o QR code no app do banco.</small></div>
      <ol class="pix-passos"><li>Toque em <b>Copiar código</b>.</li><li>No app do seu banco, abra <b>Pix › Pix Copia e Cola</b> e cole.</li><li>Confira o nome e o valor e pague.</li></ol>
      <textarea class="input pix-codigo" readonly rows="4" aria-label="Código Pix copia e cola">${esc(codigo)}</textarea>
      <button class="btn" id="copiar">Copiar código</button>
      <p class="muted" style="font-size:12px;margin:0">Depois de pagar, toque em <b>Já paguei</b> para a recepção conferir e dar baixa.</p>
      <button class="btn ghost" id="fechar">Fechar</button>`;
    const area = el.querySelector(".pix-codigo");
    el.querySelector("#copiar").onclick = async () => {
      try { await navigator.clipboard.writeText(codigo); }
      catch { area.focus(); area.select(); document.execCommand?.("copy"); }
      toast("Código copiado");
    };
    el.querySelector("#fechar").onclick = fechar;
  });
}

function imprimirRecibo(m, nome, academia) {
  const r = document.createElement("div");
  r.id = "recibo";
  r.innerHTML = `<div class="rc-cab"><b>${esc(academia?.nome || "Academia")}</b>${academia?.endereco ? `<small>${esc(academia.endereco)}</small>` : ""}</div>
    <h2>Recibo</h2>
    <p>Recebemos de <b>${esc(nome)}</b> o valor de <b>${reais(m.valor)}</b>, ${m.tipo === "matricula" ? "referente à <b>taxa de matrícula</b>" : `referente à mensalidade de
      <b>${esc(mesExtenso(m.competencia))}</b>${m.meses > 1 ? ` (${esc(m.plano || "plano")}, cobrindo ${m.meses} meses)` : m.plano ? ` (${esc(m.plano)})` : ""}`}.</p>
    <p>Pago em ${dataLonga(m.pagoEm)}${m.forma ? ` · ${esc(m.forma)}` : ""}.</p>
    <p class="rc-num">Nº ${esc(m.id)}</p>
    <p class="rc-obs">Este recibo não substitui a nota fiscal.</p>`;
  document.body.appendChild(r);
  document.body.classList.add("imprimindo");
  const limpar = () => { r.remove(); document.body.classList.remove("imprimindo"); window.removeEventListener("afterprint", limpar); };
  window.addEventListener("afterprint", limpar);
  window.print();
  setTimeout(limpar, 1500);
}

export default {
  menu: "perfil",
  vivo: true,
  montar(el, params, ctx) {
    const e = ctx.estado, fin = e.financeiro, hoje = hojeISO(), pix = e.academia?.pix || null;
    if (["aPagar", "pagos"].includes(params[0])) aba = params[0];
    if (!aba) aba = abaInicial(fin);
    const aPagar = fin?.aPagar || [], pagos = fin?.pagos || [], s = situacaoDoPortal(fin, hoje);
    const atrasadas = aPagar.filter(m => statusMensalidade(m, hoje) === "atrasado").length;
    const avisados = new Set([...(e.avisosPagamento || []), ...aPagar.filter(m => m.avisado).map(m => m.id)]);

    const linhaAPagar = m => {
      const st = statusMensalidade(m, hoje), avisou = avisados.has(m.id);
      return `<div class="card pg-item${st === "atrasado" ? " atrasado" : ""}">
        <div class="pg-linha"><div><b>${esc(mesDe(m.competencia, m))}</b><small>${st === "atrasado" ? "venceu" : "vence"} ${dataLonga(m.vencimento)}</small></div><b class="pg-valor">${reais(m.valor)}</b></div>
        ${avisou ? `<p class="pg-avisado">Você avisou que pagou. A recepção vai conferir e dar baixa.</p>`
          : fin.cobranca === "cartao" ? `<p class="muted pg-nota">Cobrança automática no cartão de crédito.</p>`
          : `<div class="pg-acoes">${pix ? `<button class="btn" data-pix="${esc(m.id)}">Pagar com Pix</button>` : ""}<button class="btn ghost" data-paguei="${esc(m.id)}">Já paguei</button></div>
            ${pix ? "" : `<p class="muted pg-nota">Pague na recepção (Pix, dinheiro ou cartão).</p>`}`}
      </div>`;
    };
    const linhaPago = m => `<div class="pg-pago"><div><b>${esc(mesDe(m.competencia, m))}${mesesTexto(m.meses)}</b><small>pago ${dataLonga(m.pagoEm)}${m.forma ? ` · ${esc(m.forma)}` : ""}</small></div>
      <b>${reais(m.valor)}</b><button class="link" data-recibo="${esc(m.id)}">Recibo</button></div>`;
    const sit = situacaoTexto(s, fin);

    el.innerHTML = `<div class="ttl ttl-alto">Pagamentos</div>
      <div class="tabs" role="tablist">
        <button role="tab" aria-selected="${aba === "aPagar"}" class="${aba === "aPagar" ? "on" : ""}${atrasadas ? " tab-atraso" : ""}" data-aba="aPagar">A pagar${aPagar.length ? ` (${aPagar.length})` : ""}</button>
        <button role="tab" aria-selected="${aba === "pagos"}" class="${aba === "pagos" ? "on" : ""}" data-aba="pagos">Pagos</button>
      </div>
      ${aba === "aPagar"
        ? `${aPagar.map(linhaAPagar).join("")}${sit ? `<div class="pg-situacao ${sit[0]}">${esc(sit[1])}</div>` : ""}`
        : pagos.length ? `<div class="card pg-lista">${pagos.map(linhaPago).join("")}</div><p class="muted" style="font-size:12px;text-align:center;margin:0">Pagamentos dos últimos 12 meses.</p>`
          : `<p class="vazio">Nenhum pagamento registrado nos últimos 12 meses.</p>`}
      <a class="link" href="#perfil" style="text-align:center;display:block">‹ Voltar ao perfil</a>`;

    el.querySelectorAll("[data-aba]").forEach(b => b.onclick = () => { aba = b.dataset.aba; this.montar(el, [], ctx); });
    el.querySelectorAll("[data-pix]").forEach(b => b.onclick = () => abrirPix(pix, aPagar.find(m => m.id === b.dataset.pix), e.perfil?.nome || ""));
    el.querySelectorAll("[data-paguei]").forEach(b => b.onclick = async () => {
      const m = aPagar.find(x => x.id === b.dataset.paguei);
      if (!await perguntar("Avisar que pagou?", `${mesDe(m.competencia, m)} · ${reais(m.valor)}. A recepção confere no extrato e dá baixa.`, "Já paguei", "Cancelar")) return;
      b.disabled = true;
      try { await avisarPagamento(m.id); toast("Aviso enviado"); }
      catch (err) { console.error(err); b.disabled = false; toast("Não consegui enviar. Tente de novo."); }
    });
    el.querySelectorAll("[data-recibo]").forEach(b => b.onclick = () => imprimirRecibo(pagos.find(m => m.id === b.dataset.recibo), e.perfil?.nome || "", e.academia));
  }
};
